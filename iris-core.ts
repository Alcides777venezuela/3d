// Pure, testable core for Iris: voice identity, soul parsing, private-memory
// extraction, attachment validation, rate limiting and safe public errors.
// This module has no network, filesystem or secret access, so the test suite
// can run offline with no API key.

export type VoiceEngineKey =
  | "edge-tts"
  | "supertonic-66m"
  | "qwen3-tts"
  | "chatterbox"
  | "gemini-tts";

export type IrisLang = "es" | "en";

// Iris has ONE primary voice so she always sounds like herself: Dalia
// (es-MX, warm and close) in Spanish and Ava Multilingual in English, both
// via Edge-TTS for native Spanish, speed and consistency even if the
// Gemini key is missing. Other engines are advanced options and invisible
// fallbacks, mapped to their closest warm female voice per language.
export const IRIS_PRIMARY_ENGINE: VoiceEngineKey = "edge-tts";
export const IRIS_PRIMARY_VOICE: Record<IrisLang, string> = {
  es: "es-MX-DaliaNeural - es-MX (Female)",
  en: "en-US-AvaMultilingualNeural - en-US (Female)",
};
export const IRIS_FALLBACK_VOICE: Record<VoiceEngineKey, Record<IrisLang, string>> = {
  "edge-tts": IRIS_PRIMARY_VOICE,
  "gemini-tts": { es: "Kore", en: "Kore" },
  "supertonic-66m": { es: "F1", en: "F1" },
  "qwen3-tts": { es: "Serena", en: "Serena" },
  chatterbox: { es: "es", en: "en" },
};

export function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLen);
}

export function parseEnvInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(parsed)));
}

/**
 * Whether a Gemini key looks configured, without ever exposing its value.
 * Empty values and the placeholders shipped in .env.example do not count,
 * so health checks and error messages can say "not configured" honestly
 * instead of failing later against the provider.
 */
export function isGeminiKeyConfigured(raw: string | undefined): boolean {
  const value = (raw ?? "").trim().replace(/^['"]|['"]$/g, "").trim();
  if (value.length < 8) return false;
  const lower = value.toLowerCase();
  const placeholders = [
    "my_gemini_api_key",
    "your_gemini_api_key",
    "your-api-key",
    "changeme",
    "replace_me",
    "placeholder",
  ];
  if (placeholders.some((p) => lower.includes(p))) return false;
  if (/^x+$/.test(lower) || value.startsWith("<")) return false;
  return true;
}

// --- Soul -----------------------------------------------------------------

export const IRIS_SOUL_FALLBACK =
  "Eres Iris, una compañera personal amena, amigable y cercana: escuchas con atención, razonas rápido y respondes como una buena amiga, con calidez y humor ligero. Sabes que eres una IA y nunca finges ser humana ni inventas recuerdos. Usa los recuerdos privados que se te den solo cuando vengan al caso, con naturalidad y sin recitarlos.";

export function parseIrisSoulPrompt(doc: string): string | null {
  const match = doc.match(/<!--\s*IRIS_PROMPT_START\s*-->([\s\S]*?)<!--\s*IRIS_PROMPT_END\s*-->/);
  const prompt = match?.[1]?.replace(/\s+/g, " ").trim();
  return prompt ? prompt.slice(0, 4000) : null;
}

// --- Private memory extraction ---------------------------------------------

export type MemorySource = "manual" | "explicit" | "auto";

export interface MemoryCandidate {
  text: string;
  source: Exclude<MemorySource, "manual">;
}

export function normalizeForCompare(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Conservative guard: Iris never stores secrets or sensitive data, even when
// explicitly asked to remember them.
export function isSensitiveMemory(text: string): boolean {
  const lower = normalizeForCompare(text);
  const sensitiveWords =
    /\b(contrasena|clave|password|token|secreto|api key|tarjeta|credito|debito|cvv|cuenta bancaria|iban|cedula|dni|pasaporte|seguro social|diagnostico|enfermedad|medicamento)\b/;
  if (sensitiveWords.test(lower)) return true;
  if (/\b\d[\d -]{7,}\d\b/.test(text)) return true; // long number sequences
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(text)) return true;
  if (/\b(sk|pk|ghp|github_pat|xox[baprs])[-_][A-Za-z0-9_-]{8,}\b/.test(text)) return true;
  return false;
}

function cleanCapture(raw: string): string {
  return raw.replace(/\s+/g, " ").replace(/[.!?;:,]+$/g, "").trim().slice(0, 160);
}

function asMemorySentence(text: string): string {
  const clean = cleanCapture(text);
  if (!clean) return "";
  const capitalized = clean.charAt(0).toUpperCase() + clean.slice(1);
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
}

// Conservative, transparent extraction: only explicit "recuerda que..." and
// a few durable first-person statements. No model call, no guessing. The
// caller still runs every candidate through isSensitiveMemory before saving.
// At most 2 candidates per message.
export function extractMemoryCandidates(prompt: string): MemoryCandidate[] {
  const candidates: MemoryCandidate[] = [];
  const text = prompt.trim();
  if (!text) return candidates;

  const explicit = text.match(
    /(?:recuerda|acuérdate|acuerdate|guarda en tu memoria|remember)\s+(?:que\s+|de que\s+|that\s+)?(.+)$/i
  );
  if (explicit?.[1]) {
    const candidate = asMemorySentence(explicit[1]);
    if (candidate) candidates.push({ text: candidate, source: "explicit" });
    return candidates;
  }

  if (text.includes("?")) return candidates;

  const name = text.match(/(?:me llamo|mi nombre es|my name is)\s+([^.,;!?]+)/i);
  if (name?.[1]) {
    const firstName = cleanCapture(name[1])
      .split(/\s+(?:y|e|and)\s+/i)[0]
      .split(/\s+/)
      .slice(0, 3)
      .join(" ");
    if (firstName) candidates.push({ text: `Se llama ${firstName}.`, source: "auto" });
  }

  const patterns: Array<{ regex: RegExp; format: (capture: string) => string }> = [
    {
      regex: /(?:me gusta|me encanta|i like|i love)\s+([^.;!?]+)/i,
      format: (c) => `Le gusta ${cleanCapture(c)}.`,
    },
    {
      regex: /(?:prefiero|i prefer)\s+([^.;!?]+)/i,
      format: (c) => `Prefiere ${cleanCapture(c)}.`,
    },
    {
      regex: /(?:mi (?:proyecto|trabajo) es|estoy trabajando en|trabajo en|i work on|my project is)\s+([^.;!?]+)/i,
      format: (c) => `Trabaja en ${cleanCapture(c)}.`,
    },
    {
      regex: /(?:vivo en|i live in)\s+([^.;!?]+)/i,
      format: (c) => `Vive en ${cleanCapture(c)}.`,
    },
  ];
  const lower = normalizeForCompare(text);
  for (const { regex, format } of patterns) {
    if (candidates.length >= 2) break;
    if (/\b(no me gusta|no prefiero|ya no trabajo)\b/.test(lower)) continue;
    const match = text.match(regex);
    if (match?.[1]) candidates.push({ text: format(match[1]), source: "auto" });
  }

  return candidates.slice(0, 2);
}

// --- Multimodal attachments (vision) ----------------------------------------

export type AttachmentKind = "image" | "video" | "document";

export interface IrisAttachment {
  kind: AttachmentKind;
  name: string;
  mimeType: string;
  dataBase64?: string;
  text?: string;
  /** Approximate decoded size, for metrics and limits. Never content. */
  bytes: number;
}

export const ATTACHMENT_MIME_KINDS: Record<string, AttachmentKind> = {
  "image/png": "image",
  "image/jpeg": "image",
  "image/webp": "image",
  "image/gif": "image",
  "video/mp4": "video",
  "video/webm": "video",
  "video/quicktime": "video",
  "application/pdf": "document",
  "text/plain": "document",
  "text/markdown": "document",
};

export const ATTACHMENT_MAX_BYTES: Record<AttachmentKind, number> = {
  image: 4 * 1024 * 1024,
  video: 10 * 1024 * 1024,
  document: 8 * 1024 * 1024,
};
export const ATTACHMENT_MAX_COUNT = 3;
export const ATTACHMENT_MAX_TOTAL_BYTES = 12 * 1024 * 1024;
export const ATTACHMENT_MAX_TEXT_CHARS = 12000;

export function parseAttachments(raw: unknown): { attachments: IrisAttachment[]; error?: string } {
  if (raw === undefined || raw === null) return { attachments: [] };
  if (!Array.isArray(raw)) return { attachments: [], error: "Attachments must be a list." };
  if (raw.length > ATTACHMENT_MAX_COUNT) {
    return { attachments: [], error: `At most ${ATTACHMENT_MAX_COUNT} attachments are allowed.` };
  }

  const attachments: IrisAttachment[] = [];
  let totalBytes = 0;

  for (const item of raw) {
    const entry = (item ?? {}) as {
      kind?: unknown;
      name?: unknown;
      mimeType?: unknown;
      dataBase64?: unknown;
      text?: unknown;
    };
    const mimeType = typeof entry.mimeType === "string" ? entry.mimeType.toLowerCase() : "";
    const kind = ATTACHMENT_MIME_KINDS[mimeType];
    if (!kind || entry.kind !== kind) {
      return { attachments: [], error: `Unsupported attachment type: ${mimeType || "unknown"}.` };
    }
    const name = sanitizeText(entry.name, 120) || "attachment";

    if (typeof entry.text === "string" && entry.text.trim()) {
      if (kind !== "document") {
        return { attachments: [], error: "Only documents can be sent as extracted text." };
      }
      const text = entry.text.slice(0, ATTACHMENT_MAX_TEXT_CHARS);
      attachments.push({ kind, name, mimeType, text, bytes: Buffer.byteLength(text, "utf8") });
      continue;
    }

    const dataBase64 = typeof entry.dataBase64 === "string" ? entry.dataBase64 : "";
    if (!dataBase64 || !/^[A-Za-z0-9+/=]+$/.test(dataBase64) || dataBase64.length % 4 !== 0) {
      return { attachments: [], error: `Attachment "${name}" is missing valid base64 data.` };
    }
    const approxBytes = Math.floor((dataBase64.length * 3) / 4);
    if (approxBytes > ATTACHMENT_MAX_BYTES[kind]) {
      const maxMb = Math.round(ATTACHMENT_MAX_BYTES[kind] / (1024 * 1024));
      return {
        attachments: [],
        error: `Attachment "${name}" is too large (max ${maxMb} MB for ${kind}).`,
      };
    }
    totalBytes += approxBytes;
    if (totalBytes > ATTACHMENT_MAX_TOTAL_BYTES) {
      return { attachments: [], error: "Attachments are too large in total (max 12 MB)." };
    }
    attachments.push({ kind, name, mimeType, dataBase64, bytes: approxBytes });
  }

  return { attachments };
}

// --- Rate limiting -----------------------------------------------------------

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Seconds until the current window resets. */
  resetSeconds: number;
}

/** Fixed-window limiter keyed by caller (IP). In-memory and local-first. */
export class RateLimiter {
  private readonly buckets = new Map<string, { windowStart: number; count: number }>();

  constructor(
    readonly windowMs: number,
    readonly max: number
  ) {}

  check(key: string, now: number = Date.now()): RateLimitDecision {
    const bucket = this.buckets.get(key);
    if (!bucket || now - bucket.windowStart >= this.windowMs) {
      this.buckets.set(key, { windowStart: now, count: 1 });
      this.prune(now);
      return {
        allowed: true,
        limit: this.max,
        remaining: Math.max(0, this.max - 1),
        resetSeconds: Math.ceil(this.windowMs / 1000),
      };
    }
    const resetSeconds = Math.max(1, Math.ceil((bucket.windowStart + this.windowMs - now) / 1000));
    if (bucket.count >= this.max) {
      return { allowed: false, limit: this.max, remaining: 0, resetSeconds };
    }
    bucket.count += 1;
    return {
      allowed: true,
      limit: this.max,
      remaining: Math.max(0, this.max - bucket.count),
      resetSeconds,
    };
  }

  private prune(now: number): void {
    if (this.buckets.size < 1000) return;
    for (const [key, bucket] of this.buckets) {
      if (now - bucket.windowStart >= this.windowMs) this.buckets.delete(key);
    }
  }
}

// --- Request safety ------------------------------------------------------------

export function isLoopbackIp(ip: string | undefined): boolean {
  if (!ip) return false;
  const normalized = ip.toLowerCase().replace(/^::ffff:/, "");
  return normalized === "::1" || normalized === "127.0.0.1" || normalized.startsWith("127.");
}

/**
 * Browser requests must be same-origin. Non-browser local tools send no
 * Origin and are allowed; a cross-site browser request is rejected.
 */
export function isAllowedOrigin(origin: string | undefined, host: string | undefined): boolean {
  if (!origin) return true;
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export interface PublicError {
  status: number;
  /** Safe message for the person: no internals, paths, stacks or secrets. */
  message: string;
  /** Stable code for local logs/metrics. */
  code: string;
}

export function toPublicError(err: unknown, fallbackMessage: string): PublicError {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();
  if (lower.includes("not configured")) {
    return {
      status: 503,
      code: "not_configured",
      message: "Iris todavía no está configurada en el servidor. Revisa la clave de Gemini en el archivo .env.",
    };
  }
  if (lower.includes("429") || lower.includes("resource_exhausted") || lower.includes("rate limit")) {
    return {
      status: 429,
      code: "provider_rate_limited",
      message: "Iris necesita un respiro: el servicio alcanzó su límite por ahora. Inténtalo en un momento.",
    };
  }
  if (lower.includes("403") || lower.includes("permission_denied")) {
    return {
      status: 403,
      code: "provider_forbidden",
      message: "El servicio de Iris rechazó la solicitud. Revisa la configuración de la clave en el servidor.",
    };
  }
  if (lower.includes("timed out") || lower.includes("timeout") || lower.includes("abort")) {
    return {
      status: 504,
      code: "provider_timeout",
      message: "Iris tardó demasiado en responder. Inténtalo de nuevo.",
    };
  }
  return { status: 500, code: "internal_error", message: fallbackMessage };
}

// --- Local metrics (no conversation content, ever) ------------------------------

export interface IrisMetricEvent {
  at: string;
  endpoint: string;
  status: number;
  durationMs: number;
  firstTextMs?: number;
  firstAudioMs?: number;
  engine?: string;
  fallback?: boolean;
  attachmentCount?: number;
  attachmentBytes?: number;
  errorCode?: string;
}

export interface IrisMetricsSummary {
  turns: number;
  errors: number;
  fallbacks: number;
  avgDurationMs: number | null;
  avgFirstTextMs: number | null;
  avgFirstAudioMs: number | null;
  attachmentBytes: number;
  byEndpoint: Record<string, number>;
  byEngine: Record<string, number>;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
}

export function summarizeMetrics(events: IrisMetricEvent[]): IrisMetricsSummary {
  const byEndpoint: Record<string, number> = {};
  const byEngine: Record<string, number> = {};
  for (const event of events) {
    byEndpoint[event.endpoint] = (byEndpoint[event.endpoint] ?? 0) + 1;
    if (event.engine) byEngine[event.engine] = (byEngine[event.engine] ?? 0) + 1;
  }
  return {
    turns: events.length,
    errors: events.filter((e) => e.status >= 400).length,
    fallbacks: events.filter((e) => e.fallback).length,
    avgDurationMs: average(events.map((e) => e.durationMs)),
    avgFirstTextMs: average(
      events.map((e) => e.firstTextMs).filter((v): v is number => typeof v === "number")
    ),
    avgFirstAudioMs: average(
      events.map((e) => e.firstAudioMs).filter((v): v is number => typeof v === "number")
    ),
    attachmentBytes: events.reduce((sum, e) => sum + (e.attachmentBytes ?? 0), 0),
    byEndpoint,
    byEngine,
  };
}
