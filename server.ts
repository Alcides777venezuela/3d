import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

type VoiceEngineKey = "edge-tts" | "qwen3-tts" | "chatterbox" | "gemini-tts";

interface CachedVoiceEntry {
  buffer: Buffer;
  contentType: string;
  engineLabel: string;
}

interface HfSpaceDefinition {
  key: VoiceEngineKey;
  spaceId: string;
  label: string;
  host: string;
  endpoint: string;
  category: string;
  voicesEs: string[];
  voicesEn: string[];
}

const HF_SPEECH_SPACES: Record<Exclude<VoiceEngineKey, "gemini-tts">, HfSpaceDefinition> = {
  "edge-tts": {
    key: "edge-tts",
    spaceId: "innoai/Edge-TTS-Text-to-Speech",
    label: "HF Edge-TTS",
    host: "https://innoai-edge-tts-text-to-speech.hf.space",
    endpoint: "/gradio_api/call/tts_interface",
    category: "speech-synthesis",
    voicesEs: [
      "es-MX-DaliaNeural - es-MX (Female)",
      "es-ES-XimenaNeural - es-ES (Female)",
      "es-ES-ElviraNeural - es-ES (Female)",
      "es-MX-JorgeNeural - es-MX (Male)",
    ],
    voicesEn: [
      "en-US-AvaMultilingualNeural - en-US (Female)",
      "en-US-AriaNeural - en-US (Female)",
      "en-US-JennyNeural - en-US (Female)",
      "en-US-AndrewMultilingualNeural - en-US (Male)",
    ],
  },
  "qwen3-tts": {
    key: "qwen3-tts",
    spaceId: "Qwen/Qwen3-TTS",
    label: "HF Qwen3-TTS",
    host: "https://qwen-qwen3-tts.hf.space",
    endpoint: "/gradio_api/call/generate_custom_voice",
    category: "speech-synthesis",
    voicesEs: ["Vivian", "Serena", "Ono_anna", "Sohee", "Ryan", "Aiden"],
    voicesEn: ["Vivian", "Serena", "Ono_anna", "Sohee", "Ryan", "Aiden"],
  },
  chatterbox: {
    key: "chatterbox",
    spaceId: "ResembleAI/Chatterbox-Multilingual-TTS",
    label: "HF Chatterbox",
    host: "https://resembleai-chatterbox-multilingual-tts.hf.space",
    endpoint: "/gradio_api/call/generate_tts_audio",
    category: "speech-synthesis",
    voicesEs: ["es", "en", "fr", "pt", "it", "ja"],
    voicesEn: ["en", "es", "fr", "pt", "it", "ja"],
  },
};

const ALLOWED_GEMINI_VOICES = new Set(["Kore", "Zephyr", "Puck", "Charon", "Fenrir"]);
const ALLOWED_ENGINES = new Set<VoiceEngineKey>([
  "edge-tts",
  "qwen3-tts",
  "chatterbox",
  "gemini-tts",
]);

const DEFAULT_GREETINGS: Record<string, string> = {
  es: "Hola, soy Iris. Ahora tengo voz neuronal desde Hugging Face y autonomía propia.",
  en: "Hi, I'm Iris. My neural voice is now powered by Hugging Face Speech Synthesis.",
};

const MAX_CACHE_ENTRIES = 32;
const ttsCache = new Map<string, CachedVoiceEntry>();

function getCachedAudio(key: string): CachedVoiceEntry | undefined {
  const hit = ttsCache.get(key);
  if (!hit) return undefined;
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  return hit;
}

function setCachedAudio(key: string, entry: CachedVoiceEntry): void {
  if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey !== undefined) {
      ttsCache.delete(oldestKey);
    }
  }
  ttsCache.set(key, entry);
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function validateSafeHfFileUrl(rawUrl: string, expectedHost: string): string {
  const parsed = new URL(rawUrl, expectedHost);
  const expected = new URL(expectedHost);
  if (parsed.protocol !== "https:") {
    throw new Error("Unsafe audio protocol returned by Speech Space.");
  }
  if (parsed.hostname !== expected.hostname) {
    throw new Error("Audio host mismatch from Hugging Face Space.");
  }
  if (!parsed.pathname.startsWith("/gradio_api/file=")) {
    throw new Error("Unexpected Gradio file path.");
  }
  return parsed.toString();
}

function extractGradioCompleteData(ssePayload: string): unknown[] {
  const lines = ssePayload.split(/\r?\n/);
  let currentEvent = "";
  let errorPayload = "";

  for (const line of lines) {
    if (line.startsWith("event:")) {
      currentEvent = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      const dataStr = line.slice(5).trim();
      if (currentEvent === "complete") {
        const parsed = JSON.parse(dataStr);
        if (Array.isArray(parsed)) return parsed;
      } else if (currentEvent === "error") {
        errorPayload = dataStr;
      }
    }
  }
  throw new Error(errorPayload || "Gradio stream ended without complete audio output.");
}

async function callGradioSpaceAudio(
  space: HfSpaceDefinition,
  payloadData: unknown[],
  timeoutMs = 22000
): Promise<{ buffer: Buffer; contentType: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const postRes = await fetch(`${space.host}${space.endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: payloadData }),
      signal: controller.signal,
    });

    if (!postRes.ok) {
      throw new Error(`HF Space ${space.spaceId} returned HTTP ${postRes.status}`);
    }

    const postJson = (await postRes.json()) as { event_id?: string };
    if (!postJson.event_id || !/^[a-zA-Z0-9_-]+$/.test(postJson.event_id)) {
      throw new Error(`HF Space ${space.spaceId} returned invalid event id.`);
    }

    const sseRes = await fetch(`${space.host}${space.endpoint}/${postJson.event_id}`, {
      signal: controller.signal,
    });
    if (!sseRes.ok) {
      throw new Error(`HF Space SSE returned HTTP ${sseRes.status}`);
    }

    const sseText = await sseRes.text();
    const resultArr = extractGradioCompleteData(sseText);
    const firstFile = resultArr[0] as { url?: string; path?: string } | null | undefined;
    const candidateUrl =
      firstFile?.url ||
      (firstFile?.path ? `${space.host}/gradio_api/file=${firstFile.path}` : "");

    if (!candidateUrl) {
      throw new Error(`HF Space ${space.spaceId} returned no audio URL.`);
    }

    const safeFileUrl = validateSafeHfFileUrl(candidateUrl, space.host);
    const audioRes = await fetch(safeFileUrl, { signal: controller.signal });
    if (!audioRes.ok) {
      throw new Error(`Audio download failed with HTTP ${audioRes.status}`);
    }

    const contentType = audioRes.headers.get("content-type") || (safeFileUrl.endsWith(".mp3") ? "audio/mpeg" : "audio/wav");
    const arrBuf = await audioRes.arrayBuffer();
    const buffer = Buffer.from(arrBuf);
    if (buffer.byteLength < 128) {
      throw new Error(`Empty audio returned by ${space.spaceId}`);
    }
    return { buffer, contentType };
  } finally {
    clearTimeout(timer);
  }
}

async function synthesizeWithEngine(
  engine: VoiceEngineKey,
  text: string,
  lang: "es" | "en",
  requestedVoice: string,
  styleNote: string
): Promise<CachedVoiceEntry> {
  if (engine === "edge-tts") {
    const space = HF_SPEECH_SPACES["edge-tts"];
    const allowed = new Set([...space.voicesEs, ...space.voicesEn]);
    const defaultVoice = lang === "es" ? space.voicesEs[0] : space.voicesEn[0];
    const voice = allowed.has(requestedVoice) ? requestedVoice : defaultVoice;
    const { buffer, contentType } = await callGradioSpaceAudio(space, [text, voice, 4, 4]);
    return {
      buffer,
      contentType: contentType.includes("audio/") ? contentType : "audio/mpeg",
      engineLabel: `${space.spaceId} (${voice.split(" - ")[0]})`,
    };
  }

  if (engine === "qwen3-tts") {
    const space = HF_SPEECH_SPACES["qwen3-tts"];
    const allowed = new Set([...space.voicesEs, ...space.voicesEn]);
    const speaker = allowed.has(requestedVoice) ? requestedVoice : "Vivian";
    const qwenLang = lang === "es" ? "Spanish" : "English";
    const style = styleNote || "Warm, futuristic, expressive friendly AI assistant";
    const { buffer, contentType } = await callGradioSpaceAudio(
      space,
      [text, qwenLang, speaker, style, "0.6B"],
      25000
    );
    return {
      buffer,
      contentType: contentType.includes("audio/") ? contentType : "audio/wav",
      engineLabel: `${space.spaceId} (${speaker})`,
    };
  }

  if (engine === "chatterbox") {
    const space = HF_SPEECH_SPACES.chatterbox;
    const allowed = new Set(space.voicesEs);
    const langCode = allowed.has(requestedVoice) ? requestedVoice : lang;
    const { buffer, contentType } = await callGradioSpaceAudio(
      space,
      [
        text,
        langCode,
        {
          path: "/tmp/gradio/fc0ffab4335914812f05054d8960a66bb0e075df096b52bf64978e4f4abccbbd/fr_f1.flac",
          url: "https://github.com/gradio-app/gradio/raw/main/test/test_files/audio_sample.wav",
          meta: { _type: "gradio.FileData" },
        },
        0.55,
        0.8,
        0,
        0.5,
      ],
      25000
    );
    return {
      buffer,
      contentType: contentType.includes("audio/") ? contentType : "audio/wav",
      engineLabel: `${space.spaceId} (${langCode})`,
    };
  }

  // Gemini TTS fallback / native option
  const voiceName = ALLOWED_GEMINI_VOICES.has(requestedVoice) ? requestedVoice : "Kore";
  const ai = getAiClient();
  const response = await ai.models.generateContent({
    model: "gemini-3.8-flash-lite-tts",
    contents: [
      {
        role: "user",
        parts: [
          {
            text,
            speechMetadata: {
              style:
                styleNote ||
                "Warm, articulate, friendly futuristic AI assistant, clear natural cadence",
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error("Gemini TTS returned no audio data.");
  }

  return {
    buffer: Buffer.from(base64Audio, "base64"),
    contentType: "audio/wav",
    engineLabel: `gemini-3.8-flash-lite-tts (${voiceName})`,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: "16kb" }));

  // Live catalog of Hugging Face Speech Synthesis Spaces + integrated engines
  app.get("/api/iris/spaces", async (_req: Request, res: Response) => {
    let hubSpaces: Array<{ id: string; likes: number; sdk: string }> = [];
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 4500);
      const hubRes = await fetch(
        "https://huggingface.co/api/spaces?filter=speech-synthesis&sort=likes&direction=-1&limit=8",
        { signal: controller.signal }
      );
      clearTimeout(t);
      if (hubRes.ok) {
        const raw = (await hubRes.json()) as Array<{ id?: string; likes?: number; sdk?: string }>;
        hubSpaces = raw
          .filter((s) => typeof s.id === "string")
          .slice(0, 6)
          .map((s) => ({
            id: s.id as string,
            likes: typeof s.likes === "number" ? s.likes : 0,
            sdk: typeof s.sdk === "string" ? s.sdk : "gradio",
          }));
      }
    } catch {
      hubSpaces = [];
    }

    res.json({
      source: "https://huggingface.co/spaces?category=speech-synthesis",
      engines: [
        {
          key: "edge-tts",
          spaceId: HF_SPEECH_SPACES["edge-tts"].spaceId,
          label: HF_SPEECH_SPACES["edge-tts"].label,
          url: "https://huggingface.co/spaces/innoai/Edge-TTS-Text-to-Speech",
          voicesEs: HF_SPEECH_SPACES["edge-tts"].voicesEs,
          voicesEn: HF_SPEECH_SPACES["edge-tts"].voicesEn,
        },
        {
          key: "qwen3-tts",
          spaceId: HF_SPEECH_SPACES["qwen3-tts"].spaceId,
          label: HF_SPEECH_SPACES["qwen3-tts"].label,
          url: "https://huggingface.co/spaces/Qwen/Qwen3-TTS",
          voicesEs: HF_SPEECH_SPACES["qwen3-tts"].voicesEs,
          voicesEn: HF_SPEECH_SPACES["qwen3-tts"].voicesEn,
        },
        {
          key: "chatterbox",
          spaceId: HF_SPEECH_SPACES.chatterbox.spaceId,
          label: HF_SPEECH_SPACES.chatterbox.label,
          url: "https://huggingface.co/spaces/ResembleAI/Chatterbox-Multilingual-TTS",
          voicesEs: HF_SPEECH_SPACES.chatterbox.voicesEs,
          voicesEn: HF_SPEECH_SPACES.chatterbox.voicesEn,
        },
        {
          key: "gemini-tts",
          spaceId: "google/gemini-3.8-flash-lite-tts",
          label: "Gemini Neural TTS",
          url: "https://huggingface.co/spaces?category=speech-synthesis",
          voicesEs: Array.from(ALLOWED_GEMINI_VOICES),
          voicesEn: Array.from(ALLOWED_GEMINI_VOICES),
        },
      ],
      trendingHubSpaces: hubSpaces,
    });
  });

  // Autonomous mind + conversation endpoint powered by Gemini
  app.post("/api/iris/think", async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        mode?: unknown;
        prompt?: unknown;
        lang?: unknown;
        history?: unknown;
        context?: {
          idleSeconds?: unknown;
          pointerActive?: unknown;
          interactionCount?: unknown;
          engine?: unknown;
          mood?: unknown;
        };
      };

      const mode = body.mode === "autonomous" ? "autonomous" : "chat";
      const lang: "es" | "en" = body.lang === "en" ? "en" : "es";
      const userPrompt = sanitizeText(body.prompt, 400);

      if (mode === "chat" && !userPrompt) {
        res.status(400).json({ error: "Message prompt is required for chat mode." });
        return;
      }

      const historyItems = Array.isArray(body.history)
        ? body.history
            .slice(-6)
            .map((h) => {
              const item = h as { role?: unknown; text?: unknown };
              const r = item?.role === "iris" ? "Iris" : "User";
              const t = sanitizeText(item?.text, 220);
              return t ? `${r}: ${t}` : "";
            })
            .filter(Boolean)
        : [];

      const idleSeconds =
        typeof body.context?.idleSeconds === "number"
          ? Math.max(0, Math.min(3600, Math.round(body.context.idleSeconds)))
          : 0;
      const pointerActive = Boolean(body.context?.pointerActive);
      const interactionCount =
        typeof body.context?.interactionCount === "number"
          ? Math.max(0, Math.min(999, Math.round(body.context.interactionCount)))
          : 0;
      const activeEngine = sanitizeText(body.context?.engine, 60) || "HF Edge-TTS";

      const systemInstruction =
        lang === "es"
          ? `Eres Iris, una asistente de IA viva, curiosa, cálida, perspicaz y autónoma que habita un estudio 3D futurista y habla con síntesis de voz de Hugging Face (${activeEngine}).
Responde SIEMPRE en español natural, directo y conversacional (1 o 2 frases cortas, máximo 190 caracteres, listas para hablar en voz alta sin emojis ni markdown).
Además de responder, decide tu estado de ánimo ('curious' | 'happy' | 'thoughtful' | 'alert' | 'playful'), un gesto corporal ('nod' | 'tilt' | 'wave' | 'lean' | 'none') y hacia dónde mirar en la escena (gazeX entre -0.7 y 0.7, gazeY entre -0.4 y 0.4).`
          : `You are Iris, a lively, curious, warm, perceptive autonomous AI assistant living inside a futuristic 3D studio and speaking via Hugging Face Speech Synthesis (${activeEngine}).
ALWAYS reply in natural, concise conversational English (1-2 short spoken sentences, max 190 characters, no emojis or markdown).
Choose your mood ('curious' | 'happy' | 'thoughtful' | 'alert' | 'playful'), a physical gesture ('nod' | 'tilt' | 'wave' | 'lean' | 'none'), and gaze coordinates (gazeX in [-0.7, 0.7], gazeY in [-0.4, 0.4]).`;

      const contentsPrompt =
        mode === "autonomous"
          ? `Estado sensorial actual: idle=${idleSeconds}s, cursorActivo=${pointerActive}, interacciones=${interactionCount}, motorVoz=${activeEngine}.
Historial reciente:
${historyItems.join("\n") || "(ninguno)"}

Genera un pensamiento espontáneo, saludo curioso o comentario breve y natural propio de una IA viva observando el estudio sin repetirse.`
          : `Historial reciente:
${historyItems.join("\n") || "(primera interacción)"}

Usuario dice: "${userPrompt}"`;

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: contentsPrompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
              mood: { type: Type.STRING },
              gesture: { type: Type.STRING },
              gazeX: { type: Type.NUMBER },
              gazeY: { type: Type.NUMBER },
            },
            required: ["reply", "mood", "gesture", "gazeX", "gazeY"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim()) as {
        reply?: string;
        mood?: string;
        gesture?: string;
        gazeX?: number;
        gazeY?: number;
      };

      const validMoods = new Set(["curious", "happy", "thoughtful", "alert", "playful"]);
      const validGestures = new Set(["nod", "tilt", "wave", "lean", "none"]);

      const reply = sanitizeText(parsed.reply, 240);
      if (!reply) {
        res.status(502).json({ error: "Iris mind returned an empty thought." });
        return;
      }

      res.json({
        reply,
        mood: parsed.mood && validMoods.has(parsed.mood) ? parsed.mood : "curious",
        gesture: parsed.gesture && validGestures.has(parsed.gesture) ? parsed.gesture : "nod",
        gazeX:
          typeof parsed.gazeX === "number" && Number.isFinite(parsed.gazeX)
            ? Math.max(-0.75, Math.min(0.75, parsed.gazeX))
            : 0,
        gazeY:
          typeof parsed.gazeY === "number" && Number.isFinite(parsed.gazeY)
            ? Math.max(-0.45, Math.min(0.45, parsed.gazeY))
            : 0,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to generate Iris thought.";
      const lower = message.toLowerCase();
      const status = lower.includes("not configured")
        ? 503
        : lower.includes("429") || lower.includes("resource_exhausted")
          ? 429
          : lower.includes("403") || lower.includes("permission_denied")
            ? 403
            : 500;
      console.error("Iris think error:", message);
      res.status(status).json({ error: message });
    }
  });

  // Speech synthesis powered by Hugging Face Spaces + Gemini TTS fallback
  app.post("/api/iris/voice", async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        text?: unknown;
        lang?: unknown;
        engine?: unknown;
        voice?: unknown;
        style?: unknown;
      };

      const lang: "es" | "en" = body.lang === "en" ? "en" : "es";
      const requestedEngine: VoiceEngineKey =
        typeof body.engine === "string" && ALLOWED_ENGINES.has(body.engine as VoiceEngineKey)
          ? (body.engine as VoiceEngineKey)
          : "edge-tts";
      const requestedVoice = typeof body.voice === "string" ? body.voice.trim() : "";
      const styleNote = sanitizeText(body.style, 140);
      const rawText = sanitizeText(body.text, 280);
      const text = rawText || DEFAULT_GREETINGS[lang];

      const cacheKey = `${requestedEngine}:${requestedVoice}:${lang}:${text}`;
      const cached = getCachedAudio(cacheKey);
      if (cached) {
        res.setHeader("Content-Type", cached.contentType);
        res.setHeader("X-Iris-Voice-Engine", cached.engineLabel);
        res.setHeader("Cache-Control", "no-store");
        res.status(200).send(cached.buffer);
        return;
      }

      const fallbackChain: VoiceEngineKey[] = [requestedEngine];
      if (requestedEngine !== "edge-tts") fallbackChain.push("edge-tts");
      if (requestedEngine !== "gemini-tts") fallbackChain.push("gemini-tts");

      let lastErr: Error | null = null;
      for (const candidateEngine of fallbackChain) {
        try {
          const voiceForCandidate =
            candidateEngine === requestedEngine ? requestedVoice : "";
          const entry = await synthesizeWithEngine(
            candidateEngine,
            text,
            lang,
            voiceForCandidate,
            styleNote
          );
          setCachedAudio(cacheKey, entry);
          res.setHeader("Content-Type", entry.contentType);
          res.setHeader("X-Iris-Voice-Engine", entry.engineLabel);
          res.setHeader("Cache-Control", "no-store");
          res.status(200).send(entry.buffer);
          return;
        } catch (engineErr) {
          lastErr = engineErr instanceof Error ? engineErr : new Error(String(engineErr));
          console.warn(`Iris voice engine ${candidateEngine} failed:`, lastErr.message);
        }
      }

      const msg = lastErr?.message || "All speech synthesis engines failed.";
      const lower = msg.toLowerCase();
      const status = lower.includes("not configured")
        ? 503
        : lower.includes("429") || lower.includes("resource_exhausted")
          ? 429
          : 502;
      res.status(status).json({ error: msg });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to synthesize voice.";
      console.error("Iris voice synthesis error:", message);
      res.status(500).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    const distIndex = path.join(distDir, "index.html");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      if (fs.existsSync(distIndex)) {
        res.sendFile(distIndex);
      } else {
        res.status(404).send("Build output not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Iris server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
