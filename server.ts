import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

const ALLOWED_VOICES = new Set(["Kore", "Zephyr", "Puck", "Charon", "Fenrir"]);
const DEFAULT_GREETINGS: Record<string, string> = {
  es: "Hola, soy Iris, tu asistente de inteligencia artificial. Estoy lista para ayudarte.",
  en: "Hi, I'm Iris, your smart AI assistant. I'm ready whenever you are.",
};

const MAX_CACHE_ENTRIES = 24;
const ttsCache = new Map<string, Buffer>();

function getCachedAudio(key: string): Buffer | undefined {
  const hit = ttsCache.get(key);
  if (!hit) return undefined;
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  return hit;
}

function setCachedAudio(key: string, audio: Buffer): void {
  if (ttsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey !== undefined) {
      ttsCache.delete(oldestKey);
    }
  }
  ttsCache.set(key, audio);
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

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: "16kb" }));

  app.post("/api/iris/voice", async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as {
        text?: unknown;
        lang?: unknown;
        voice?: unknown;
      };

      const lang = body.lang === "en" ? "en" : "es";
      const voiceName =
        typeof body.voice === "string" && ALLOWED_VOICES.has(body.voice)
          ? body.voice
          : "Kore";

      const rawText =
        typeof body.text === "string"
          ? body.text.replace(/[\u0000-\u001f\u007f]/g, " ").trim()
          : "";

      const text = (rawText || DEFAULT_GREETINGS[lang]).slice(0, 280);
      const cacheKey = `${voiceName}:${lang}:${text}`;
      const cached = getCachedAudio(cacheKey);

      if (cached) {
        res.setHeader("Content-Type", "audio/wav");
        res.setHeader("Cache-Control", "no-store");
        res.status(200).send(cached);
        return;
      }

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

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({
          error: "Voice synthesis returned no audio data.",
        });
        return;
      }

      const wavBuffer = Buffer.from(base64Audio, "base64");
      setCachedAudio(cacheKey, wavBuffer);

      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Cache-Control", "no-store");
      res.status(200).send(wavBuffer);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to synthesize voice.";
      const lower = message.toLowerCase();
      const status = lower.includes("not configured")
        ? 503
        : lower.includes("429") || lower.includes("resource_exhausted")
          ? 429
          : lower.includes("403") || lower.includes("permission_denied")
            ? 403
            : 500;
      console.error("Iris voice synthesis error:", message);
      res.status(status).json({ error: message });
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
