// Offline tests for Iris's pure core: no secrets, no network, no server.
// Run with `bun run test` (tsx + node:test).
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  IRIS_FALLBACK_VOICE,
  IRIS_PRIMARY_ENGINE,
  IRIS_PRIMARY_VOICE,
  ATTACHMENT_MAX_BYTES,
  ATTACHMENT_MAX_TEXT_CHARS,
  RateLimiter,
  extractMemoryCandidates,
  isSmartMemoryEnabled,
  makeTextExcerpt,
  shouldRunSmartMemory,
  validateSmartMemoryProposals,
  isAllowedOrigin,
  isGeminiKeyConfigured,
  isLoopbackIp,
  isSensitiveMemory,
  parseAttachments,
  parseEnvInt,
  parseIrisSoulPrompt,
  summarizeMetrics,
  toPublicError,
  classifyGeminiFileState,
  largeVideoMaxBytes,
  shouldUseLargeVideoRoute,
  validateLargeVideoUpload,
} from "../iris-core.ts";

describe("voz principal de Iris", () => {
  it("es Dalia en español y Ava en inglés, vía Edge-TTS", () => {
    assert.equal(IRIS_PRIMARY_ENGINE, "edge-tts");
    assert.match(IRIS_PRIMARY_VOICE.es, /Dalia/);
    assert.match(IRIS_PRIMARY_VOICE.en, /Ava/);
  });

  it("los respaldos mantienen una voz cálida por idioma", () => {
    assert.equal(IRIS_FALLBACK_VOICE["gemini-tts"].es, "Kore");
    assert.equal(IRIS_FALLBACK_VOICE.chatterbox.es, "es");
    assert.equal(IRIS_FALLBACK_VOICE["edge-tts"], IRIS_PRIMARY_VOICE);
  });
});

describe("alma de Iris", () => {
  it("extrae el bloque marcado y colapsa espacios", () => {
    const doc = "# Alma\n<!-- IRIS_PROMPT_START -->\nEres Iris,\n  compañera cercana.\n<!-- IRIS_PROMPT_END -->\nfin";
    assert.equal(parseIrisSoulPrompt(doc), "Eres Iris, compañera cercana.");
  });

  it("devuelve null sin bloque marcado", () => {
    assert.equal(parseIrisSoulPrompt("# Sin bloque"), null);
    assert.equal(parseIrisSoulPrompt(""), null);
  });
});

describe("memoria: extracción y rechazo de sensibles", () => {
  it("extrae un recuerdo explícito", () => {
    const candidates = extractMemoryCandidates("Recuerda que mi proyecto favorito es Iris");
    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].source, "explicit");
    assert.match(candidates[0].text, /proyecto favorito es Iris/);
  });

  it("extrae nombre y gustos durables, máximo 2", () => {
    const candidates = extractMemoryCandidates(
      "Me llamo Alcides y me gusta el marketing digital"
    );
    assert.equal(candidates.length, 2);
    assert.match(candidates[0].text, /Se llama Alcides/);
    assert.match(candidates[1].text, /Le gusta el marketing digital/);
  });

  it("no extrae de preguntas ni negaciones simples", () => {
    assert.equal(extractMemoryCandidates("¿Te gusta el café?").length, 0);
    assert.equal(extractMemoryCandidates("No me gusta madrugar").length, 0);
  });

  it("rechaza secretos y datos sensibles", () => {
    assert.equal(isSensitiveMemory("Mi clave es 1234"), true);
    assert.equal(isSensitiveMemory("Mi contraseña del banco"), true);
    assert.equal(isSensitiveMemory("Tarjeta 4111 1111 1111 1111"), true);
    assert.equal(isSensitiveMemory("Escríbeme a persona@example.com"), true);
    assert.equal(isSensitiveMemory("Le gusta el marketing digital."), false);
    assert.equal(isSensitiveMemory("Se llama Alcides."), false);
  });

  it("un explícito sensible se detecta para rechazarlo al guardar", () => {
    const [candidate] = extractMemoryCandidates("Recuerda que mi clave es secreta123");
    assert.ok(candidate);
    assert.equal(isSensitiveMemory(candidate.text), true);
  });
});

describe("adjuntos de visión", () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString("base64");

  it("acepta una imagen válida y calcula su tamaño", () => {
    const { attachments, error } = parseAttachments([
      { kind: "image", name: "foto.png", mimeType: "image/png", dataBase64: png },
    ]);
    assert.equal(error, undefined);
    assert.equal(attachments.length, 1);
    assert.equal(attachments[0].kind, "image");
    assert.ok(attachments[0].bytes > 0);
  });

  it("acepta texto extraído solo en documentos", () => {
    const ok = parseAttachments([
      { kind: "document", name: "nota.txt", mimeType: "text/plain", text: "Hola Iris" },
    ]);
    assert.equal(ok.error, undefined);
    const bad = parseAttachments([
      { kind: "image", name: "foto.png", mimeType: "image/png", text: "no" },
    ]);
    assert.match(bad.error ?? "", /Only documents/);
  });

  it("rechaza tipos no soportados, base64 inválido y exceso de archivos", () => {
    assert.match(
      parseAttachments([{ kind: "image", name: "x.svg", mimeType: "image/svg+xml", dataBase64: png }])
        .error ?? "",
      /Unsupported/
    );
    assert.match(
      parseAttachments([{ kind: "image", name: "x.png", mimeType: "image/png", dataBase64: "!!!" }])
        .error ?? "",
      /base64/
    );
    const many = Array.from({ length: 4 }, () => ({
      kind: "image",
      name: "x.png",
      mimeType: "image/png",
      dataBase64: png,
    }));
    assert.match(parseAttachments(many).error ?? "", /At most 3/);
  });

  it("rechaza una imagen demasiado grande", () => {
    const huge = Buffer.alloc(4 * 1024 * 1024 + 1024).toString("base64");
    const { error } = parseAttachments([
      { kind: "image", name: "grande.png", mimeType: "image/png", dataBase64: huge },
    ]);
    assert.match(error ?? "", /too large/);
  });
});

describe("rate limiter", () => {
  it("permite hasta el máximo y luego bloquea con reset", () => {
    const limiter = new RateLimiter(60_000, 2);
    const t0 = 1_000_000;
    assert.equal(limiter.check("1.2.3.4", t0).allowed, true);
    const second = limiter.check("1.2.3.4", t0 + 1000);
    assert.equal(second.allowed, true);
    assert.equal(second.remaining, 0);
    const third = limiter.check("1.2.3.4", t0 + 2000);
    assert.equal(third.allowed, false);
    assert.ok(third.resetSeconds > 0);
  });

  it("separa por IP y se reinicia tras la ventana", () => {
    const limiter = new RateLimiter(10_000, 1);
    const t0 = 5_000_000;
    assert.equal(limiter.check("a", t0).allowed, true);
    assert.equal(limiter.check("b", t0).allowed, true);
    assert.equal(limiter.check("a", t0 + 100).allowed, false);
    assert.equal(limiter.check("a", t0 + 10_001).allowed, true);
  });
});

describe("seguridad de solicitudes", () => {
  it("reconoce loopback y rechaza IPs remotas", () => {
    assert.equal(isLoopbackIp("127.0.0.1"), true);
    assert.equal(isLoopbackIp("::1"), true);
    assert.equal(isLoopbackIp("::ffff:127.0.0.1"), true);
    assert.equal(isLoopbackIp("192.168.1.10"), false);
    assert.equal(isLoopbackIp(undefined), false);
  });

  it("solo permite origen del mismo host", () => {
    assert.equal(isAllowedOrigin(undefined, "localhost:3000"), true);
    assert.equal(isAllowedOrigin("http://localhost:3000", "localhost:3000"), true);
    assert.equal(isAllowedOrigin("https://evil.example", "localhost:3000"), false);
    assert.equal(isAllowedOrigin("no-es-url", "localhost:3000"), false);
  });

  it("los errores públicos no filtran internos", () => {
    const secret = toPublicError(new Error("GEMINI_API_KEY is not configured."), "fallback");
    assert.equal(secret.status, 503);
    assert.doesNotMatch(secret.message, /GEMINI_API_KEY/);
    const internal = toPublicError(
      new Error("boom at /home/user/server.ts:123 key=abc"),
      "Iris no pudo responder."
    );
    assert.equal(internal.status, 500);
    assert.equal(internal.message, "Iris no pudo responder.");
    assert.equal(toPublicError(new Error("429 RESOURCE_EXHAUSTED"), "x").status, 429);
    assert.equal(toPublicError(new Error("timed out after 9500ms"), "x").status, 504);
  });
});

describe("métricas locales sin contenido", () => {
  it("resume turnos, errores, fallbacks y latencias", () => {
    const summary = summarizeMetrics([
      {
        at: "2026-12-11T00:00:00.000Z",
        endpoint: "/api/iris/stream",
        status: 200,
        durationMs: 2000,
        firstTextMs: 400,
        firstAudioMs: 900,
        engine: "edge-tts",
        attachmentCount: 1,
        attachmentBytes: 1000,
      },
      {
        at: "2026-12-11T00:01:00.000Z",
        endpoint: "/api/iris/stream",
        status: 503,
        durationMs: 100,
        engine: "edge-tts",
        fallback: true,
        errorCode: "not_configured",
      },
    ]);
    assert.equal(summary.turns, 2);
    assert.equal(summary.errors, 1);
    assert.equal(summary.fallbacks, 1);
    assert.equal(summary.avgFirstAudioMs, 900);
    assert.equal(summary.attachmentBytes, 1000);
    assert.equal(summary.byEngine["edge-tts"], 2);
  });
});

describe("clave de Gemini configurada (sin exponerla)", () => {
  it("acepta un valor con pinta de clave real", () => {
    assert.equal(isGeminiKeyConfigured("AIzaSyExampleKey1234567890"), true);
    assert.equal(isGeminiKeyConfigured('  "AIzaSyExampleKey1234567890"  '), true);
  });

  it("rechaza vacío y los marcadores de .env.example", () => {
    assert.equal(isGeminiKeyConfigured(undefined), false);
    assert.equal(isGeminiKeyConfigured(""), false);
    assert.equal(isGeminiKeyConfigured("MY_GEMINI_API_KEY"), false);
    assert.equal(isGeminiKeyConfigured('"MY_GEMINI_API_KEY"'), false);
    assert.equal(isGeminiKeyConfigured("xxxxxxxxxxxx"), false);
    assert.equal(isGeminiKeyConfigured("<tu-clave-aqui>"), false);
  });
});

describe("variables de entorno numéricas", () => {
  it("usa el valor por defecto y acota rangos", () => {
    assert.equal(parseEnvInt(undefined, 30, 1, 100), 30);
    assert.equal(parseEnvInt("abc", 30, 1, 100), 30);
    assert.equal(parseEnvInt("0", 30, 1, 100), 1);
    assert.equal(parseEnvInt("9999", 30, 1, 100), 100);
    assert.equal(parseEnvInt("12.9", 30, 1, 100), 12);
  });
});


describe("memoria inteligente: validación de propuestas del modelo", () => {
  it("acepta recuerdos concisos y durables, máximo 2", () => {
    const result = validateSmartMemoryProposals(
      JSON.stringify({
        memories: [
          "Le gusta madrugar para trabajar en silencio.",
          "Su proyecto principal se llama Iris.",
          "Prefiere respuestas cortas por la mañana.",
        ],
      })
    );
    assert.equal(result.candidates.length, 2);
    assert.equal(result.candidates[0].source, "smart");
  });

  it("descarta sensibles, inválidos, enlaces y duplicados", () => {
    const result = validateSmartMemoryProposals(
      {
        memories: [
          "Su clave del banco es 1234.",
          "¿Le gusta el café?",
          "Mira https://example.com para más datos.",
          "Le gusta el marketing digital.",
          "Le gusta el marketing digital",
          "",
          42,
        ],
      },
      ["Le gusta el marketing digital."]
    );
    assert.equal(result.candidates.length, 0);
    assert.equal(result.rejectedSensitive, 1);
    assert.ok(result.rejectedInvalid >= 4);
  });

  it("acepta arrays y objetos {text}; JSON roto no rompe nada", () => {
    assert.equal(validateSmartMemoryProposals(["Vive en Caracas."]).candidates.length, 1);
    assert.equal(
      validateSmartMemoryProposals({ memories: [{ text: "Trabaja en marketing digital." }] })
        .candidates.length,
      1
    );
    const broken = validateSmartMemoryProposals("esto no es json");
    assert.equal(broken.candidates.length, 0);
    assert.equal(broken.rejectedInvalid, 1);
    assert.equal(validateSmartMemoryProposals(null).candidates.length, 0);
  });

  it("se puede desactivar por entorno y el filtro de costo es conservador", () => {
    assert.equal(isSmartMemoryEnabled(undefined), true);
    assert.equal(isSmartMemoryEnabled("1"), true);
    assert.equal(isSmartMemoryEnabled("0"), false);
    assert.equal(isSmartMemoryEnabled("false"), false);
    assert.equal(isSmartMemoryEnabled("OFF"), false);
    assert.equal(shouldRunSmartMemory("Hola"), false);
    assert.equal(shouldRunSmartMemory("¿Cómo estás hoy, Iris querida?"), false);
    assert.equal(
      shouldRunSmartMemory("Últimamente trabajo mejor de noche, con música suave"),
      true
    );
  });
});

describe("documentos y video más largos (inline)", () => {
  it("los límites inline ampliados son los documentados", () => {
    assert.equal(ATTACHMENT_MAX_BYTES.video, 14 * 1024 * 1024);
    assert.equal(ATTACHMENT_MAX_BYTES.document, 12 * 1024 * 1024);
    assert.equal(ATTACHMENT_MAX_BYTES.image, 4 * 1024 * 1024);
  });

  it("un texto largo se excerpta con marcador transparente", () => {
    const long = "inicio ".repeat(100) + "medio ".repeat(20000) + "final importante";
    const excerpt = makeTextExcerpt(long);
    assert.equal(excerpt.truncated, true);
    assert.equal(excerpt.originalChars, long.length);
    assert.ok(excerpt.text.length <= ATTACHMENT_MAX_TEXT_CHARS);
    assert.match(excerpt.text, /extracto: Iris no recibió el documento completo/);
    assert.match(excerpt.text, /final importante$/);
    const short = makeTextExcerpt("Hola Iris");
    assert.equal(short.truncated, false);
    assert.equal(short.text, "Hola Iris");
  });

  it("parseAttachments marca el extracto y respeta el total", () => {
    const longText = "a".repeat(60000);
    const { attachments, error } = parseAttachments([
      {
        kind: "document",
        name: "largo.txt",
        mimeType: "text/plain",
        text: longText,
        originalTextChars: 90000,
      },
    ]);
    assert.equal(error, undefined);
    assert.equal(attachments[0].textTruncated, true);
    assert.equal(attachments[0].originalTextChars, 90000);
    assert.ok((attachments[0].text ?? "").length <= ATTACHMENT_MAX_TEXT_CHARS);

    const tooLong = parseAttachments([
      {
        kind: "document",
        name: "enorme.txt",
        mimeType: "text/plain",
        text: "a".repeat(200001),
      },
    ]);
    assert.match(tooLong.error ?? "", /demasiado largo/);

    const bigVideo = Buffer.alloc(14 * 1024 * 1024 + 1024).toString("base64");
    const video = parseAttachments([
      { kind: "video", name: "v.mp4", mimeType: "video/mp4", dataBase64: bigVideo },
    ]);
    assert.match(video.error ?? "", /too large/);
  });
});

describe("video grande: validación y límites", () => {
  const maxBytes = largeVideoMaxBytes(undefined);

  it("el límite por defecto es 100 MB y se ajusta por entorno con clamp", () => {
    assert.equal(maxBytes, 100 * 1024 * 1024);
    assert.equal(largeVideoMaxBytes("50"), 50 * 1024 * 1024);
    assert.equal(largeVideoMaxBytes("0"), 1 * 1024 * 1024);
    assert.equal(largeVideoMaxBytes("99999"), 2048 * 1024 * 1024);
    assert.equal(largeVideoMaxBytes("no-es-numero"), 100 * 1024 * 1024);
  });

  it("solo supera la vía inline por encima de 14 MB", () => {
    assert.equal(shouldUseLargeVideoRoute(ATTACHMENT_MAX_BYTES.video), false);
    assert.equal(shouldUseLargeVideoRoute(ATTACHMENT_MAX_BYTES.video + 1), true);
  });

  it("acepta MP4/WebM/MOV y normaliza el MIME", () => {
    for (const [mimeType, filename, extension] of [
      ["video/mp4", "a.mp4", ".mp4"],
      ["video/webm", "a.webm", ".webm"],
      ["video/quicktime", "a.mov", ".mov"],
    ] as const) {
      const result = validateLargeVideoUpload({ mimeType, filename, sizeBytes: 1024, maxBytes });
      assert.equal(result.ok, true);
      assert.equal(result.mimeType, mimeType);
      assert.equal(result.extension, extension);
    }
  });

  it("infiere el tipo por extensión si el MIME es genérico o vacío", () => {
    const generic = validateLargeVideoUpload({
      mimeType: "application/octet-stream",
      filename: "grabacion.MOV",
      sizeBytes: 1024,
      maxBytes,
    });
    assert.equal(generic.ok, true);
    assert.equal(generic.mimeType, "video/quicktime");
    const empty = validateLargeVideoUpload({
      mimeType: "",
      filename: "clip.webm",
      sizeBytes: 1024,
      maxBytes,
    });
    assert.equal(empty.mimeType, "video/webm");
  });

  it("rechaza tipos no soportados con 400 en español", () => {
    const result = validateLargeVideoUpload({
      mimeType: "video/x-msvideo",
      filename: "a.avi",
      sizeBytes: 1024,
      maxBytes,
    });
    assert.equal(result.ok, false);
    assert.equal(result.status, 400);
    assert.match(result.error ?? "", /MP4, WebM o MOV/);
  });

  it("rechaza vacío con 400 y exceso de tamaño con 413", () => {
    const empty = validateLargeVideoUpload({
      mimeType: "video/mp4",
      filename: "a.mp4",
      sizeBytes: 0,
      maxBytes,
    });
    assert.equal(empty.status, 400);
    const huge = validateLargeVideoUpload({
      mimeType: "video/mp4",
      filename: "a.mp4",
      sizeBytes: maxBytes + 1,
      maxBytes,
    });
    assert.equal(huge.status, 413);
    assert.match(huge.error ?? "", /100 MB/);
  });
});

describe("video grande: estados de la Files API", () => {
  it("clasifica ACTIVE/PROCESSING/FAILED y lo desconocido", () => {
    assert.equal(classifyGeminiFileState("ACTIVE"), "active");
    assert.equal(classifyGeminiFileState("PROCESSING"), "processing");
    assert.equal(classifyGeminiFileState("STATE_UNSPECIFIED"), "processing");
    assert.equal(classifyGeminiFileState("FAILED"), "failed");
    assert.equal(classifyGeminiFileState(undefined), "unknown");
    assert.equal(classifyGeminiFileState("OTRA_COSA"), "unknown");
  });
});
