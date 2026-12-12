import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Brain,
  Camera,
  CameraOff,
  Ear,
  FileText,
  Film,
  Image as ImageIcon,
  LoaderCircle,
  Mic,
  Paperclip,
  Plus,
  Send,
  Square,
  Trash2,
  Volume2,
  Waves,
  X,
} from 'lucide-react';

/**
 * Iris voice experience.
 *
 * Talks to the existing backend contract in server.ts:
 *  - GET  /api/iris/spaces  -> { engines: [{ key, label, voicesEs, voicesEn }] }
 *  - POST /api/iris/stream  -> NDJSON events:
 *      { type: 'delta', text }
 *      { type: 'thought', reply, mood, gesture, gazeX, gazeY }
 *      { type: 'pcm', sampleRate: 16000, engine, dataBase64 }   // raw PCM16LE mono
 *      { type: 'audio', engine, mime, dataBase64 }              // encoded audio file
 *      { type: 'memory', saved, rejectedSensitive }
 *  - POST /api/iris/video   -> multipart large video, same NDJSON events
 *      plus { type: 'video-status', stage: 'uploading'|'processing'|'watching' }
 *      { type: 'done' }
 *      { type: 'error', status, error }
 *  - GET/POST/DELETE /api/iris/memory -> private local memories
 */

type Lang = 'es' | 'en';
type VoiceStatus = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

interface EngineOption {
  key: string;
  label: string;
  voicesEs: string[];
  voicesEn: string[];
}

interface ChatMessage {
  role: 'user' | 'iris';
  text: string;
}

interface IrisMemory {
  id: string;
  text: string;
  source: 'manual' | 'explicit' | 'auto' | 'smart';
  createdAt: string;
}

type AttachmentKind = 'image' | 'video' | 'document';

interface PendingAttachment {
  id: string;
  file: File;
  kind: AttachmentKind;
  mimeType: string;
  previewUrl: string | null;
  /** Video above the inline limit: travels via multipart + Files API. */
  largeVideo: boolean;
}

const ATTACHMENT_RULES: Record<string, { kind: AttachmentKind; maxBytes: number }> = {
  'image/png': { kind: 'image', maxBytes: 4 * 1024 * 1024 },
  'image/jpeg': { kind: 'image', maxBytes: 4 * 1024 * 1024 },
  'image/webp': { kind: 'image', maxBytes: 4 * 1024 * 1024 },
  'image/gif': { kind: 'image', maxBytes: 4 * 1024 * 1024 },
  'video/mp4': { kind: 'video', maxBytes: 100 * 1024 * 1024 },
  'video/webm': { kind: 'video', maxBytes: 100 * 1024 * 1024 },
  'video/quicktime': { kind: 'video', maxBytes: 100 * 1024 * 1024 },
  'application/pdf': { kind: 'document', maxBytes: 12 * 1024 * 1024 },
  'text/plain': { kind: 'document', maxBytes: 2 * 1024 * 1024 },
  'text/markdown': { kind: 'document', maxBytes: 2 * 1024 * 1024 },
};
const MAX_ATTACHMENTS = 3;
// Videos up to this size ride inline in JSON; above it they stream via
// multipart to the Gemini Files API (server limit, default 100 MB).
const INLINE_VIDEO_MAX_BYTES = 14 * 1024 * 1024;
const DEFAULT_LARGE_VIDEO_MAX_BYTES = 100 * 1024 * 1024;

function mimeForFile(file: File): string {
  if (file.type) return file.type.toLowerCase();
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.md')) return 'text/markdown';
  if (lower.endsWith('.txt')) return 'text/plain';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  return '';
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read-failed'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result.includes(',') ? result.slice(result.indexOf(',') + 1) : result);
    };
    reader.readAsDataURL(file);
  });
}

type StreamEvent =
  | { type: 'delta'; text?: string }
  | { type: 'thought'; reply?: string; mood?: string; gesture?: string }
  | { type: 'pcm'; sampleRate?: number; engine?: string; dataBase64?: string }
  | { type: 'audio'; engine?: string; mime?: string; dataBase64?: string }
  | { type: 'memory'; saved?: string[]; rejectedSensitive?: boolean }
  | { type: 'memory-pending' }
  | { type: 'video-status'; stage?: string }
  | { type: 'done' }
  | { type: 'error'; status?: number; error?: string };

// Iris has ONE primary voice so she always sounds like herself: Dalia
// (es-MX, warm and close) in Spanish and Ava Multilingual in English, both
// via Edge-TTS for native Spanish, speed and consistency. Other engines
// stay available only as an advanced option / invisible fallback.
const IRIS_PRIMARY_ENGINE = 'edge-tts';
const IRIS_PRIMARY_VOICE = {
  es: 'es-MX-DaliaNeural - es-MX (Female)',
  en: 'en-US-AvaMultilingualNeural - en-US (Female)',
} as const;

// Fallback catalog mirroring server.ts, used until /api/iris/spaces answers
// (and if it cannot be reached, e.g. when only the static build is served).
const FALLBACK_ENGINES: EngineOption[] = [
  {
    key: 'edge-tts',
    label: 'HF Edge-TTS (Fast)',
    voicesEs: [
      'es-MX-DaliaNeural - es-MX (Female)',
      'es-ES-XimenaNeural - es-ES (Female)',
      'es-ES-ElviraNeural - es-ES (Female)',
      'es-MX-JorgeNeural - es-MX (Male)',
    ],
    voicesEn: [
      'en-US-AvaMultilingualNeural - en-US (Female)',
      'en-US-AriaNeural - en-US (Female)',
      'en-US-JennyNeural - en-US (Female)',
      'en-US-AndrewMultilingualNeural - en-US (Male)',
    ],
  },
  {
    key: 'gemini-tts',
    label: 'Gemini Stream PCM (Fast)',
    voicesEs: ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'],
    voicesEn: ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'],
  },
  {
    key: 'supertonic-66m',
    label: 'HF Supertonic-66M (Quantized ONNX)',
    voicesEs: ['F1', 'F2', 'M1', 'M2'],
    voicesEn: ['F1', 'F2', 'M1', 'M2'],
  },
  {
    key: 'qwen3-tts',
    label: 'HF Qwen3-TTS',
    voicesEs: ['Vivian', 'Serena', 'Ono_anna', 'Sohee', 'Ryan', 'Aiden'],
    voicesEn: ['Vivian', 'Serena', 'Ono_anna', 'Sohee', 'Ryan', 'Aiden'],
  },
  {
    key: 'chatterbox',
    label: 'HF Chatterbox',
    voicesEs: ['es', 'en', 'fr', 'pt', 'it', 'ja'],
    voicesEn: ['en', 'es', 'fr', 'pt', 'it', 'ja'],
  },
];

const COPY = {
  es: {
    eyebrow: 'Iris · Tu compañera de voz y visión',
    title: 'Hola, soy Iris',
    subtitle:
      'Tu compañera amena y cercana: te escucho, veo lo que me compartes y recuerdo lo importante de ti. Háblame por micrófono, escríbeme o muéstrame una imagen, un documento o un video.',
    placeholder: 'Escríbele algo a Iris…',
    send: 'Enviar mensaje a Iris',
    stop: 'Detener a Iris',
    micStart: 'Hablar con Iris por micrófono',
    micStop: 'Detener el micrófono',
    micUnsupported:
      'Tu navegador no soporta reconocimiento de voz. Puedes escribirle a Iris en el cuadro de texto.',
    micDenied:
      'No pude acceder al micrófono. Revisa el permiso del navegador o escríbele a Iris.',
    engine: 'Motor de voz',
    voice: 'Voz',
    advancedVoice: 'Voz avanzada (opcional)',
    primaryVoiceNote: 'Iris ya tiene su propia voz. Solo abre esto si quieres experimentar con otros motores.',
    language: 'Idioma',
    you: 'Tú',
    iris: 'Iris',
    status: {
      idle: 'Lista para escucharte',
      listening: 'Escuchando… habla ahora',
      thinking: 'Pensando…',
      speaking: 'Hablando…',
      error: 'Algo salió mal',
    } as Record<VoiceStatus, string>,
    suggestions: ['Hola Iris, preséntate', 'Cuéntame algo curioso', '¿Qué puedes hacer?'],
    emptyHint: 'Tu conversación con Iris aparecerá aquí.',
    chars: 'caracteres',
    attach: 'Adjuntar imagen, documento o video',
    attachHint: 'Imagen hasta 4 MB · video corto hasta 14 MB y video grande hasta 100 MB · PDF hasta 12 MB · texto .txt/.md hasta 2 MB (Iris lee un extracto amplio si es muy largo)',
    removeAttachment: 'Quitar adjunto',
    attachmentOnly: 'Mira lo que te compartí y dime tu apreciación.',
    attached: 'Adjunto',
    tooManyFiles: 'Puedes adjuntar hasta 3 archivos a la vez.',
    unsupportedFile: 'Ese tipo de archivo no está soportado. Usa imagen, video, PDF, .txt o .md.',
    fileTooLarge: (name: string, maxMb: number) =>
      `"${name}" es demasiado grande (máximo ${maxMb} MB). Recórtalo o comprímelo e inténtalo de nuevo.`,
    oneLargeVideo: 'Puedes subir un solo video grande por turno. Quita el otro video grande o envíalos por separado.',
    largeVideoBadge: 'Video grande',
    uploadingVideo: (percent: number) => `Subiendo tu video… ${percent}%`,
    processingVideo: 'Iris está mirando tu video…',
    watchingVideo: 'Iris está mirando tu video…',
    interruptHint: 'Puedes interrumpirla hablando o escribiendo de nuevo.',
    continuousStart: 'Activar escucha continua',
    continuousStop: 'Desactivar escucha continua',
    continuousOn: 'Escucha continua activa: Iris te está escuchando. Habla y ella responderá al detectar tu silencio; si hablas mientras ella responde, se detendrá para escucharte.',
    continuousOff: 'Escucha continua apagada. Actívala solo si quieres conversar sin tocar el micrófono cada vez; puedes apagarla cuando quieras.',
    continuousUnsupported: 'La escucha continua necesita reconocimiento de voz y micrófono en este navegador. Puedes seguir escribiendo o usando el micrófono por toque si está disponible.',
    cameraStart: 'Activar cámara',
    cameraStop: 'Apagar cámara',
    cameraCapture: 'Capturar foto para Iris',
    cameraHint: 'La cámara solo se usa cuando la activas. Iris no graba ni recibe video continuo: solo verá la foto que captures explícitamente.',
    cameraDenied: 'No pude acceder a la cámara. Revisa el permiso del navegador o adjunta una imagen.',
    cameraCaptured: 'Foto capturada y adjunta. Escribe algo si quieres y pulsa enviar para que Iris la aprecie.',
    memoryTitle: 'Lo que Iris recuerda de ti',
    memoryPrivacy:
      'Su memoria es privada y local: se guarda solo en este equipo, nunca se sube a GitHub, y puedes borrarla cuando quieras. Iris no guarda claves ni datos sensibles.',
    memoryEmpty: 'Todavía no recuerda nada. Dile “recuerda que…” o añade un recuerdo aquí.',
    memoryPlaceholder: 'Añade un recuerdo, ej.: Le gusta el café sin azúcar',
    memoryAdd: 'Añadir recuerdo',
    memoryDelete: 'Borrar recuerdo',
    memoryDeleteAll: 'Borrar toda la memoria',
    memoryDeleteAllConfirm: '¿Borrar todos los recuerdos de Iris? No se puede deshacer.',
    memorySaved: (text: string) => `Guardé en mi memoria: ${text}`,
    memoryPending: 'Iris está recordando…',
    memoryRejected:
      'Eso no lo guardé: Iris no almacena claves ni datos sensibles.',
    memoryError: 'No pude acceder a la memoria de Iris. Verifica que el servidor esté corriendo.',
    memorySource: { manual: 'manual', explicit: 'le pediste recordarlo', auto: 'aprendido', smart: 'aprendido con calma' } as Record<IrisMemory['source'], string>,
  },
  en: {
    eyebrow: 'Iris · Your voice and vision companion',
    title: "Hi, I'm Iris",
    subtitle:
      'Your warm, close companion: I listen to you, see what you share and remember what matters about you. Talk to me, type, or show me an image, document or video.',
    placeholder: 'Write something to Iris…',
    send: 'Send message to Iris',
    stop: 'Stop Iris',
    micStart: 'Talk to Iris with the microphone',
    micStop: 'Stop the microphone',
    micUnsupported:
      'Your browser does not support speech recognition. You can type to Iris instead.',
    micDenied: 'I could not access the microphone. Check the browser permission or type to Iris.',
    engine: 'Voice engine',
    voice: 'Voice',
    advancedVoice: 'Advanced voice (optional)',
    primaryVoiceNote: 'Iris already has her own voice. Open this only if you want to experiment with other engines.',
    language: 'Language',
    you: 'You',
    iris: 'Iris',
    status: {
      idle: 'Ready to listen',
      listening: 'Listening… speak now',
      thinking: 'Thinking…',
      speaking: 'Speaking…',
      error: 'Something went wrong',
    } as Record<VoiceStatus, string>,
    suggestions: ['Hi Iris, introduce yourself', 'Tell me something curious', 'What can you do?'],
    emptyHint: 'Your conversation with Iris will appear here.',
    chars: 'characters',
    attach: 'Attach an image, document or video',
    attachHint: 'Image up to 4 MB · short video up to 14 MB and large video up to 100 MB · PDF up to 12 MB · .txt/.md text up to 2 MB (Iris reads a wide excerpt if it is very long)',
    removeAttachment: 'Remove attachment',
    attachmentOnly: 'Look at what I shared and tell me what you think.',
    attached: 'Attachment',
    tooManyFiles: 'You can attach up to 3 files at a time.',
    unsupportedFile: 'That file type is not supported. Use an image, video, PDF, .txt or .md.',
    fileTooLarge: (name: string, maxMb: number) =>
      `"${name}" is too large (max ${maxMb} MB). Trim or compress it and try again.`,
    oneLargeVideo: 'You can upload only one large video per turn. Remove the other large video or send them separately.',
    largeVideoBadge: 'Large video',
    uploadingVideo: (percent: number) => `Uploading your video… ${percent}%`,
    processingVideo: 'Iris is watching your video…',
    watchingVideo: 'Iris is watching your video…',
    interruptHint: 'You can interrupt her by speaking or typing again.',
    continuousStart: 'Turn on continuous listening',
    continuousStop: 'Turn off continuous listening',
    continuousOn: 'Continuous listening is on: Iris is listening to you. Speak and she will reply when she detects your silence; if you speak while she replies, she will stop to listen.',
    continuousOff: 'Continuous listening is off. Turn it on only if you want to talk without tapping the microphone each time; you can turn it off anytime.',
    continuousUnsupported: 'Continuous listening needs speech recognition and microphone access in this browser. You can keep typing or use tap-to-talk if available.',
    cameraStart: 'Turn on camera',
    cameraStop: 'Turn off camera',
    cameraCapture: 'Capture a photo for Iris',
    cameraHint: 'The camera is only used when you turn it on. Iris does not record or receive continuous video: she will only see the photo you explicitly capture.',
    cameraDenied: 'I could not access the camera. Check the browser permission or attach an image.',
    cameraCaptured: 'Photo captured and attached. Add a note if you like and press send so Iris can appreciate it.',
    memoryTitle: 'What Iris remembers about you',
    memoryPrivacy:
      'Her memory is private and local: it stays on this device, is never uploaded to GitHub, and you can erase it anytime. Iris does not store secrets or sensitive data.',
    memoryEmpty: 'She does not remember anything yet. Tell her “remember that…” or add a memory here.',
    memoryPlaceholder: 'Add a memory, e.g. Likes coffee without sugar',
    memoryAdd: 'Add memory',
    memoryDelete: 'Delete memory',
    memoryDeleteAll: 'Erase all memory',
    memoryDeleteAllConfirm: 'Erase all of Iris’s memories? This cannot be undone.',
    memorySaved: (text: string) => `Saved to my memory: ${text}`,
    memoryPending: 'Iris is remembering…',
    memoryRejected: 'I did not save that: Iris does not store secrets or sensitive data.',
    memoryError: 'I could not reach Iris’s memory. Make sure the server is running.',
    memorySource: { manual: 'manual', explicit: 'you asked her to remember', auto: 'learned', smart: 'learned gently' } as Record<IrisMemory['source'], string>,
  },
} as const;

function friendlyError(status: number | undefined, raw: string, lang: Lang): string {
  const lower = raw.toLowerCase();
  if (status === 503 || lower.includes('not configured') || lower.includes('gemini_api_key')) {
    return lang === 'es'
      ? 'Iris aún no puede pensar: falta configurar GEMINI_API_KEY en el servidor. Configúrala en el archivo .env y reinicia el servidor.'
      : 'Iris cannot think yet: GEMINI_API_KEY is not configured on the server. Set it in the .env file and restart the server.';
  }
  if (status === 429 || lower.includes('429') || lower.includes('resource_exhausted')) {
    return lang === 'es'
      ? 'Iris alcanzó el límite de uso por ahora. Espera un momento e inténtalo de nuevo.'
      : 'Iris hit its usage limit for now. Wait a moment and try again.';
  }
  if (status === 403 || lower.includes('permission_denied')) {
    return lang === 'es'
      ? 'El servidor rechazó la petición por permisos. Revisa la configuración de la clave de Gemini.'
      : 'The server rejected the request over permissions. Check the Gemini key configuration.';
  }
  return lang === 'es'
    ? `Iris no pudo responder (${raw || 'error desconocido'}). Inténtalo de nuevo.`
    : `Iris could not reply (${raw || 'unknown error'}). Please try again.`;
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// Minimal Web Speech API typing (not part of the standard TS DOM lib).
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  const ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return typeof ctor === 'function' ? (ctor as new () => SpeechRecognitionLike) : null;
}

export function IrisVoiceSection() {
  const [lang, setLang] = useState<Lang>('es');
  const [engines, setEngines] = useState<EngineOption[]>(FALLBACK_ENGINES);
  const [engineKey, setEngineKey] = useState(IRIS_PRIMARY_ENGINE);
  const [voice, setVoice] = useState<string>(IRIS_PRIMARY_VOICE.es);
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [input, setInput] = useState('');
  const [interim, setInterim] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingReply, setStreamingReply] = useState('');
  const [mood, setMood] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [micSupported] = useState<boolean>(() => getSpeechRecognitionCtor() !== null);
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [memories, setMemories] = useState<IrisMemory[]>([]);
  const [memoryInput, setMemoryInput] = useState('');
  const [memoryNotice, setMemoryNotice] = useState<string | null>(null);
  const [continuousListening, setContinuousListening] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [presenceNotice, setPresenceNotice] = useState<string | null>(null);
  const [largeVideoMaxBytes, setLargeVideoMaxBytes] = useState(DEFAULT_LARGE_VIDEO_MAX_BYTES);
  const [videoUpload, setVideoUpload] = useState<{
    percent: number;
    stage: 'uploading' | 'processing' | 'watching';
  } | null>(null);

  const copy = COPY[lang];
  const engine = engines.find((e) => e.key === engineKey) ?? engines[0];
  const voiceOptions = engine ? (lang === 'es' ? engine.voicesEs : engine.voicesEn) : [];

  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const generationRef = useRef(0);
  const streamDoneRef = useRef(true);
  const statusRef = useRef<VoiceStatus>('idle');
  const logRef = useRef<HTMLDivElement | null>(null);
  const attachmentsRef = useRef<PendingAttachment[]>([]);
  const streamingReplyRef = useRef('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const continuousRef = useRef(false);
  const micStreamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const vadTimerRef = useRef<number | null>(null);
  const noiseFloorRef = useRef(0.008);
  const voiceCandidateSinceRef = useRef<number | null>(null);
  const voiceActiveRef = useRef(false);
  const lastVoiceAtRef = useRef(0);
  const speakingSinceRef = useRef(0);
  const continuousFinalRef = useRef('');
  const continuousInterimRef = useRef('');
  const recognitionRestartRef = useRef<number | null>(null);
  const intentionalRecognitionStopRef = useRef(false);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const langRef = useRef<Lang>('es');
  const memoriesRef = useRef<IrisMemory[]>([]);
  const sendMessageRef = useRef<(text: string) => Promise<void>>(async () => {});
  const videoXhrRef = useRef<XMLHttpRequest | null>(null);

  useEffect(() => {
    attachmentsRef.current = pendingAttachments;
  }, [pendingAttachments]);

  useEffect(() => {
    streamingReplyRef.current = streamingReply;
  }, [streamingReply]);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const setStatusBoth = useCallback((next: VoiceStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  // Load the live engine/voice catalog; keep the fallback if it fails.
  useEffect(() => {
    let cancelled = false;
    fetch('/api/iris/spaces')
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as { engines?: EngineOption[]; largeVideo?: { maxBytes?: number } };
      })
      .then((data) => {
        if (cancelled || !Array.isArray(data.engines) || data.engines.length === 0) return;
        const clean = data.engines.filter(
          (e) => e && typeof e.key === 'string' && Array.isArray(e.voicesEs),
        );
        if (clean.length > 0) setEngines(clean);
        if (typeof data.largeVideo?.maxBytes === 'number' && data.largeVideo.maxBytes > 0) {
          setLargeVideoMaxBytes(data.largeVideo.maxBytes);
        }
      })
      .catch(() => {
        // Static-only serving or server down: the fallback catalog still works
        // for the selectors, and sending will surface a friendly error.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadMemories = useCallback(async (): Promise<IrisMemory[]> => {
    try {
      const res = await fetch('/api/iris/memory');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { memories?: IrisMemory[] };
      const list = Array.isArray(data.memories) ? data.memories : [];
      memoriesRef.current = list;
      setMemories(list);
      return list;
    } catch {
      // Memory panel simply stays empty if the server is unreachable.
      return memoriesRef.current;
    }
  }, []);

  useEffect(() => {
    void loadMemories();
  }, [loadMemories]);

  const addMemoryManually = useCallback(async () => {
    const text = memoryInput.trim();
    if (!text) return;
    try {
      const res = await fetch('/api/iris/memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = (await res.json()) as { memories?: IrisMemory[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      memoriesRef.current = data.memories ?? [];
      setMemories(data.memories ?? []);
      setMemoryInput('');
      setMemoryNotice(COPY[lang].memorySaved(text));
    } catch {
      setMemoryNotice(COPY[lang].memoryRejected);
    }
  }, [lang, memoryInput]);

  const deleteMemory = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/iris/memory/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { memories?: IrisMemory[] };
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      memoriesRef.current = data.memories ?? [];
      setMemories(data.memories ?? []);
    } catch {
      setMemoryNotice(COPY[lang].memoryError);
    }
  }, [lang]);

  const deleteAllMemories = useCallback(async () => {
    if (!window.confirm(COPY[lang].memoryDeleteAllConfirm)) return;
    try {
      const res = await fetch('/api/iris/memory', { method: 'DELETE' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      memoriesRef.current = [];
      setMemories([]);
      setMemoryNotice(null);
    } catch {
      setMemoryNotice(COPY[lang].memoryError);
    }
  }, [lang]);

  // Keep the selected voice valid when engine/language/catalog changes.
  useEffect(() => {
    if (voiceOptions.length > 0 && !voiceOptions.includes(voice)) {
      setVoice(voiceOptions[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineKey, lang, engines]);

  // Keep the conversation scrolled to the latest message.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, streamingReply, interim]);

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (!audioCtxRef.current) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as Record<string, unknown>).webkitAudioContext;
      if (typeof Ctor !== 'function') return null;
      audioCtxRef.current = new (Ctor as typeof AudioContext)();
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const maybeFinishSpeaking = useCallback(() => {
    if (
      streamDoneRef.current &&
      activeSourcesRef.current.size === 0 &&
      statusRef.current === 'speaking'
    ) {
      continuousFinalRef.current = '';
      continuousInterimRef.current = '';
      setStatusBoth('idle');
    }
  }, [setStatusBoth]);

  const scheduleBuffer = useCallback(
    (buffer: AudioBuffer, generation: number) => {
      const ctx = ensureAudioContext();
      if (!ctx || generation !== generationRef.current) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      const startAt = Math.max(ctx.currentTime + 0.02, nextStartTimeRef.current);
      nextStartTimeRef.current = startAt + buffer.duration;
      if (statusRef.current !== 'speaking') speakingSinceRef.current = performance.now();
      activeSourcesRef.current.add(source);
      source.onended = () => {
        activeSourcesRef.current.delete(source);
        maybeFinishSpeaking();
      };
      setStatusBoth('speaking');
      source.start(startAt);
    },
    [ensureAudioContext, maybeFinishSpeaking, setStatusBoth],
  );

  const enqueuePcm = useCallback(
    (dataBase64: string, sampleRate: number, generation: number) => {
      const ctx = ensureAudioContext();
      if (!ctx) return;
      const bytes = base64ToBytes(dataBase64);
      const sampleCount = Math.floor(bytes.byteLength / 2);
      if (sampleCount === 0) return;
      const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
      const buffer = ctx.createBuffer(1, sampleCount, sampleRate || 16000);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i += 1) {
        channel[i] = view.getInt16(i * 2, true) / 32768;
      }
      scheduleBuffer(buffer, generation);
    },
    [ensureAudioContext, scheduleBuffer],
  );

  const enqueueEncodedAudio = useCallback(
    async (dataBase64: string, generation: number) => {
      const ctx = ensureAudioContext();
      if (!ctx) return;
      const bytes = base64ToBytes(dataBase64);
      // decodeAudioData detaches the buffer, so hand it a copy.
      const copyBuffer = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer;
      try {
        const buffer = await ctx.decodeAudioData(copyBuffer);
        scheduleBuffer(buffer, generation);
      } catch {
        // Undecodable chunk: keep the text reply, skip this audio piece.
      }
    },
    [ensureAudioContext, scheduleBuffer],
  );

  const stopAll = useCallback((options?: { keepRecognition?: boolean }) => {
    generationRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    videoXhrRef.current?.abort();
    videoXhrRef.current = null;
    setVideoUpload(null);
    if (!options?.keepRecognition) {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    }
    for (const source of activeSourcesRef.current) {
      try {
        source.onended = null;
        source.stop();
      } catch {
        // Already stopped.
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    streamDoneRef.current = true;
    setInterim('');
    // Barge-in / stop: keep whatever Iris already managed to say.
    const partial = streamingReplyRef.current.trim();
    if (partial) {
      setMessages((prev) =>
        prev.length > 0 && prev[prev.length - 1].role === 'iris' && prev[prev.length - 1].text === partial
          ? prev
          : [...prev, { role: 'iris', text: partial }],
      );
      streamingReplyRef.current = '';
      setStreamingReply('');
    }
    setStatusBoth('idle');
  }, [setStatusBoth]);


  const addFiles = useCallback(
    (files: FileList | File[] | null) => {
      if (!files || files.length === 0) return;
      const incoming = Array.from(files);
      if (attachmentsRef.current.length + incoming.length > MAX_ATTACHMENTS) {
        setErrorMessage(copy.tooManyFiles);
        setStatusBoth('error');
        return;
      }
      const accepted: PendingAttachment[] = [];
      for (const file of incoming) {
        const mimeType = mimeForFile(file);
        const rule = ATTACHMENT_RULES[mimeType];
        if (!rule) {
          setErrorMessage(copy.unsupportedFile);
          setStatusBoth('error');
          return;
        }
        const maxBytes = rule.kind === 'video' ? largeVideoMaxBytes : rule.maxBytes;
        if (file.size > maxBytes) {
          setErrorMessage(
            copy.fileTooLarge(file.name, Math.max(1, Math.round(maxBytes / (1024 * 1024)))),
          );
          setStatusBoth('error');
          return;
        }
        const largeVideo = rule.kind === 'video' && file.size > INLINE_VIDEO_MAX_BYTES;
        if (
          largeVideo &&
          (attachmentsRef.current.some((a) => a.largeVideo) ||
            accepted.some((a) => a.largeVideo))
        ) {
          setErrorMessage(copy.oneLargeVideo);
          setStatusBoth('error');
          return;
        }
        accepted.push({
          id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          kind: rule.kind,
          mimeType,
          largeVideo,
          previewUrl:
            rule.kind === 'image' || rule.kind === 'video' ? URL.createObjectURL(file) : null,
        });
      }
      setErrorMessage(null);
      if (statusRef.current === 'error') setStatusBoth('idle');
      setPendingAttachments((prev) => [...prev, ...accepted]);
    },
    [copy.fileTooLarge, copy.oneLargeVideo, copy.tooManyFiles, copy.unsupportedFile, largeVideoMaxBytes, setStatusBoth],
  );

  const removeAttachment = useCallback((id: string) => {
    setPendingAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((a) => a.id !== id);
    });
  }, []);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const attachmentsToSend = attachmentsRef.current;
      const prompt =
        rawText.trim().slice(0, 400) || (attachmentsToSend.length > 0 ? copy.attachmentOnly : '');
      if (!prompt) return;
      // Barge-in: speaking/typing again interrupts Iris immediately.
      if (statusRef.current === 'thinking' || statusRef.current === 'speaking') {
        stopAll();
      } else if (statusRef.current === 'listening') {
        recognitionRef.current?.abort();
        recognitionRef.current = null;
        setInterim('');
      }
      ensureAudioContext(); // unlock audio inside the user gesture
      const generation = generationRef.current + 1;
      generationRef.current = generation;
      streamDoneRef.current = false;
      setErrorMessage(null);
      setStreamingReply('');
      streamingReplyRef.current = '';
      setMood(null);
      const attachmentLabel =
        attachmentsToSend.length > 0
          ? `\n${copy.attached}: ${attachmentsToSend.map((a) => a.file.name).join(', ')}`
          : '';
      setMessages((prev) => [...prev, { role: 'user', text: `${prompt}${attachmentLabel}` }]);
      setPendingAttachments([]);
      attachmentsRef.current = [];
      setStatusBoth('thinking');

      const controller = new AbortController();
      abortRef.current = controller;
      const history = messages.slice(-4).map((m) => ({ role: m.role, text: m.text }));
      let replyText = '';
      let sawError = false;

      try {
        const largeVideo = attachmentsToSend.find((a) => a.largeVideo) ?? null;
        const smallAttachments = attachmentsToSend.filter((a) => !a.largeVideo);
        const attachments = await Promise.all(
          smallAttachments.map(async (attachment) => {
            const base = {
              kind: attachment.kind,
              name: attachment.file.name,
              mimeType: attachment.mimeType,
            };
            if (
              attachment.mimeType === 'text/plain' ||
              attachment.mimeType === 'text/markdown'
            ) {
              const fullText = await attachment.file.text();
              // Send up to 200k chars; the server excerpts transparently
              // and tells Iris when she did not receive the whole document.
              return {
                ...base,
                text: fullText.slice(0, 200000),
                originalTextChars: fullText.length,
              };
            }
            return { ...base, dataBase64: await fileToBase64(attachment.file) };
          }),
        );
        for (const attachment of smallAttachments) {
          if (attachment.previewUrl) URL.revokeObjectURL(attachment.previewUrl);
        }

        const handleEvent = (event: StreamEvent) => {
          if (generation !== generationRef.current) return;
          switch (event.type) {
            case 'video-status':
              if (event.stage === 'processing' || event.stage === 'watching') {
                setVideoUpload({ percent: 100, stage: event.stage });
              } else if (event.stage === 'uploading') {
                setVideoUpload((prev) => ({ percent: prev?.percent ?? 100, stage: 'uploading' }));
              }
              break;
            case 'delta':
              setVideoUpload(null);
              replyText += event.text ?? '';
              setStreamingReply(replyText);
              break;
            case 'thought':
              if (event.reply) {
                replyText = event.reply;
                setStreamingReply(replyText);
              }
              if (event.mood) setMood(event.mood);
              break;
            case 'pcm':
              if (event.dataBase64) {
                enqueuePcm(event.dataBase64, event.sampleRate ?? 16000, generation);
              }
              break;
            case 'audio':
              if (event.dataBase64) void enqueueEncodedAudio(event.dataBase64, generation);
              break;
            case 'memory':
              if (event.saved && event.saved.length > 0) {
                setMemoryNotice(event.saved.map((text) => COPY[lang].memorySaved(text)).join(' '));
                void loadMemories();
              } else if (event.rejectedSensitive) {
                setMemoryNotice(COPY[lang].memoryRejected);
              }
              break;
            case 'memory-pending': {
              // Smart memory runs after the reply; show a discreet note and
              // refresh the panel a couple of times without interrupting.
              setMemoryNotice(COPY[lang].memoryPending);
              const knownIds = new Set(memoriesRef.current.map((m) => m.id));
              const poll = async (attempt: number) => {
                if (generation !== generationRef.current) return;
                const list = await loadMemories();
                const fresh = list.filter((m) => !knownIds.has(m.id) && m.source === 'smart');
                if (fresh.length > 0) {
                  setMemoryNotice(
                    fresh.map((m) => COPY[lang].memorySaved(m.text)).join(' '),
                  );
                } else if (attempt < 2) {
                  window.setTimeout(() => void poll(attempt + 1), 5000);
                } else {
                  setMemoryNotice((prev) =>
                    prev === COPY[lang].memoryPending ? null : prev,
                  );
                }
              };
              window.setTimeout(() => void poll(0), 4000);
              break;
            }
            case 'error':
              sawError = true;
              setVideoUpload(null);
              setErrorMessage(friendlyError(event.status, event.error ?? '', lang));
              setStatusBoth('error');
              break;
            case 'done':
              setVideoUpload(null);
              break;
            default:
              break;
          }
        };

        const processNdjsonChunk = (state: { pending: string }, chunk: string) => {
          state.pending += chunk;
          let newlineIndex = state.pending.indexOf('\n');
          while (newlineIndex >= 0) {
            const line = state.pending.slice(0, newlineIndex).trim();
            state.pending = state.pending.slice(newlineIndex + 1);
            if (line) {
              try {
                handleEvent(JSON.parse(line) as StreamEvent);
              } catch {
                // Ignore malformed NDJSON lines.
              }
            }
            newlineIndex = state.pending.indexOf('\n');
          }
        };
        const flushNdjson = (state: { pending: string }) => {
          const tail = state.pending.trim();
          state.pending = '';
          if (!tail) return;
          try {
            handleEvent(JSON.parse(tail) as StreamEvent);
          } catch {
            // Ignore malformed trailing data.
          }
        };

        if (largeVideo) {
          // Large video: streamed multipart upload with progress (XHR is
          // the reliable way to observe upload progress), then the same
          // NDJSON turn while Iris watches it via the Files API.
          setVideoUpload({ percent: 0, stage: 'uploading' });
          try {
            await new Promise<void>((resolve, reject) => {
              const form = new FormData();
              form.append('video', largeVideo.file, largeVideo.file.name);
              form.append('prompt', prompt);
              form.append('lang', lang);
              form.append('engine', engineKey);
              form.append('voice', voice);
              form.append('history', JSON.stringify(history));
              form.append('attachments', JSON.stringify(attachments));
              const xhr = new XMLHttpRequest();
              videoXhrRef.current = xhr;
              const state = { pending: '' };
              let seenChars = 0;
              const onAbort = () => xhr.abort();
              controller.signal.addEventListener('abort', onAbort);
              xhr.open('POST', '/api/iris/video');
              xhr.upload.onprogress = (event) => {
                if (event.lengthComputable && event.total > 0) {
                  setVideoUpload({
                    percent: Math.min(100, Math.round((event.loaded / event.total) * 100)),
                    stage: 'uploading',
                  });
                }
              };
              xhr.onprogress = () => {
                const text = xhr.responseText.slice(seenChars);
                seenChars = xhr.responseText.length;
                if (xhr.status >= 200 && xhr.status < 300) processNdjsonChunk(state, text);
              };
              xhr.onload = () => {
                controller.signal.removeEventListener('abort', onAbort);
                if (videoXhrRef.current === xhr) videoXhrRef.current = null;
                if (xhr.status >= 200 && xhr.status < 300) {
                  const text = xhr.responseText.slice(seenChars);
                  processNdjsonChunk(state, text);
                  flushNdjson(state);
                  resolve();
                } else {
                  let detail = '';
                  try {
                    detail = (JSON.parse(xhr.responseText) as { error?: string }).error ?? '';
                  } catch {
                    detail = `HTTP ${xhr.status}`;
                  }
                  reject(Object.assign(new Error(detail), { status: xhr.status }));
                }
              };
              xhr.onerror = () => {
                controller.signal.removeEventListener('abort', onAbort);
                if (videoXhrRef.current === xhr) videoXhrRef.current = null;
                reject(new TypeError('network'));
              };
              xhr.onabort = () => {
                controller.signal.removeEventListener('abort', onAbort);
                if (videoXhrRef.current === xhr) videoXhrRef.current = null;
                reject(new DOMException('Aborted', 'AbortError'));
              };
              xhr.send(form);
            });
          } finally {
            if (largeVideo.previewUrl) URL.revokeObjectURL(largeVideo.previewUrl);
            if (generation === generationRef.current) setVideoUpload(null);
          }
        } else {
        const res = await fetch('/api/iris/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'chat',
            prompt,
            lang,
            engine: engineKey,
            voice,
            history,
            attachments,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          let detail = '';
          try {
            const data = (await res.json()) as { error?: string };
            detail = data.error ?? '';
          } catch {
            detail = `HTTP ${res.status}`;
          }
          throw Object.assign(new Error(detail), { status: res.status });
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        const state = { pending: '' };
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          processNdjsonChunk(state, decoder.decode(value, { stream: true }));
        }
        flushNdjson(state);
        }
      } catch (err) {
        if (generation !== generationRef.current) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        sawError = true;
        const status = (err as { status?: number }).status;
        const raw = err instanceof Error ? err.message : '';
        const isNetwork = err instanceof TypeError;
        setErrorMessage(
          isNetwork
            ? lang === 'es'
              ? 'No pude conectar con el servidor de Iris. Verifica que esté corriendo (bun run dev) e inténtalo de nuevo.'
              : 'I could not reach the Iris server. Make sure it is running (bun run dev) and try again.'
            : friendlyError(status, raw, lang),
        );
        setStatusBoth('error');
      } finally {
        if (generation === generationRef.current) {
          streamDoneRef.current = true;
          if (replyText.trim()) {
            const finalReply = replyText.trim();
            setMessages((prev) => [...prev, { role: 'iris', text: finalReply }]);
          }
          setStreamingReply('');
          if (!sawError) {
            if (activeSourcesRef.current.size > 0) setStatusBoth('speaking');
            else if (statusRef.current !== 'error') setStatusBoth('idle');
          }
          abortRef.current = null;
        }
      }
    },
    [
      copy.attached,
      copy.attachmentOnly,
      engineKey,
      enqueueEncodedAudio,
      enqueuePcm,
      ensureAudioContext,
      lang,
      loadMemories,
      messages,
      setStatusBoth,
      stopAll,
      voice,
    ],
  );


  useEffect(() => {
    sendMessageRef.current = sendMessage;
  }, [sendMessage]);

  // ---- Continuous listening (opt-in): VAD + speech recognition + barge-in ----
  const stopContinuousListening = useCallback(() => {
    continuousRef.current = false;
    setContinuousListening(false);
    if (vadTimerRef.current !== null) window.clearInterval(vadTimerRef.current);
    vadTimerRef.current = null;
    if (recognitionRestartRef.current !== null) {
      window.clearTimeout(recognitionRestartRef.current);
      recognitionRestartRef.current = null;
    }
    intentionalRecognitionStopRef.current = true;
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    micSourceRef.current?.disconnect();
    micSourceRef.current = null;
    analyserRef.current?.disconnect();
    analyserRef.current = null;
    micStreamRef.current?.getTracks().forEach((track) => track.stop());
    micStreamRef.current = null;
    voiceActiveRef.current = false;
    voiceCandidateSinceRef.current = null;
    continuousFinalRef.current = '';
    continuousInterimRef.current = '';
    setInterim('');
    if (statusRef.current === 'listening') setStatusBoth('idle');
  }, [setStatusBoth]);

  const startContinuousRecognition = useCallback(() => {
    if (!continuousRef.current || recognitionRef.current) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = langRef.current === 'es' ? 'es-MX' : 'en-US';
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      let interimText = '';
      const busyAtResult =
        statusRef.current === 'thinking' || statusRef.current === 'speaking';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) {
          // Discard final segments heard while Iris talks and the user has
          // not been confirmed by the VAD: they are usually her own echo.
          if (!busyAtResult || voiceActiveRef.current) {
            continuousFinalRef.current += `${result[0].transcript} `;
          }
        } else interimText += result[0].transcript;
      }
      continuousInterimRef.current = interimText;
      const busyNow = statusRef.current === 'thinking' || statusRef.current === 'speaking';
      // While Iris speaks, do not show (possibly her own echo) until the VAD
      // has confirmed the user is really talking over her.
      if (!busyNow || voiceActiveRef.current) {
        setInterim(`${continuousFinalRef.current}${interimText}`.trim());
      }
    };
    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setErrorMessage(COPY[langRef.current].micDenied);
        setStatusBoth('error');
        stopContinuousListening();
      }
      // 'no-speech' / 'aborted' / network hiccups: onend restarts us.
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      if (continuousRef.current && !intentionalRecognitionStopRef.current) {
        recognitionRestartRef.current = window.setTimeout(() => {
          recognitionRestartRef.current = null;
          startContinuousRecognition();
        }, 300);
      }
      intentionalRecognitionStopRef.current = false;
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      if (continuousRef.current) {
        recognitionRestartRef.current = window.setTimeout(() => {
          recognitionRestartRef.current = null;
          startContinuousRecognition();
        }, 600);
      }
    }
  }, [setStatusBoth, stopContinuousListening]);

  const finalizeContinuousTurn = useCallback(() => {
    const text = `${continuousFinalRef.current}${continuousInterimRef.current}`.trim();
    continuousFinalRef.current = '';
    continuousInterimRef.current = '';
    voiceActiveRef.current = false;
    voiceCandidateSinceRef.current = null;
    setInterim('');
    // Restart recognition with a clean buffer for the next turn; it keeps
    // running while Iris thinks/speaks so voice barge-in can interrupt her.
    intentionalRecognitionStopRef.current = true;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    if (text) void sendMessageRef.current(text);
    if (continuousRef.current) {
      recognitionRestartRef.current = window.setTimeout(() => {
        recognitionRestartRef.current = null;
        startContinuousRecognition();
      }, 350);
    }
  }, [startContinuousRecognition]);

  const startContinuousListening = useCallback(async () => {
    if (!micSupported || !navigator.mediaDevices?.getUserMedia) {
      setErrorMessage(copy.continuousUnsupported);
      setStatusBoth('error');
      return;
    }
    // Stop any tap-to-talk recognition first; continuous mode replaces it.
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    ensureAudioContext();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch {
      setErrorMessage(copy.micDenied);
      setStatusBoth('error');
      return;
    }
    const ctx = ensureAudioContext();
    if (!ctx) {
      stream.getTracks().forEach((track) => track.stop());
      setErrorMessage(copy.continuousUnsupported);
      setStatusBoth('error');
      return;
    }
    micStreamRef.current = stream;
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);
    micSourceRef.current = source;
    analyserRef.current = analyser;
    noiseFloorRef.current = 0.008;
    voiceActiveRef.current = false;
    voiceCandidateSinceRef.current = null;
    continuousFinalRef.current = '';
    continuousInterimRef.current = '';
    continuousRef.current = true;
    setContinuousListening(true);
    setErrorMessage(null);
    if (statusRef.current === 'error' || statusRef.current === 'listening') {
      setStatusBoth('idle');
    }
    startContinuousRecognition();

    const samples = new Float32Array(analyser.fftSize);
    let voiceStartedAt = 0;
    vadTimerRef.current = window.setInterval(() => {
      const node = analyserRef.current;
      if (!node || !continuousRef.current) return;
      node.getFloatTimeDomainData(samples);
      let sum = 0;
      for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
      const rms = Math.sqrt(sum / samples.length);
      const now = performance.now();
      const busyNow = statusRef.current === 'thinking' || statusRef.current === 'speaking';
      const inGrace =
        statusRef.current === 'speaking' && now - speakingSinceRef.current < 700;
      // Higher bar while Iris talks, so her own voice (echo) rarely triggers
      // a false barge-in; echo cancellation helps, but is not perfect.
      const threshold = busyNow
        ? Math.max(0.055, noiseFloorRef.current * 6)
        : Math.max(0.018, noiseFloorRef.current * 3.2);

      if (rms > threshold && !inGrace) {
        if (voiceCandidateSinceRef.current === null) {
          voiceCandidateSinceRef.current = now;
        }
        lastVoiceAtRef.current = now;
        const confirmMs = busyNow ? 350 : 220;
        if (!voiceActiveRef.current && now - voiceCandidateSinceRef.current >= confirmMs) {
          voiceActiveRef.current = true;
          voiceStartedAt = now;
          if (busyNow) {
            // Voice barge-in: drop anything transcribed so far (likely echo),
            // stop Iris, and listen to the new turn.
            continuousFinalRef.current = '';
            continuousInterimRef.current = '';
            setInterim('');
            stopAll({ keepRecognition: true });
          }
        }
      } else {
        if (rms < threshold * 0.7) voiceCandidateSinceRef.current = null;
        if (!voiceActiveRef.current) {
          noiseFloorRef.current = Math.min(
            0.03,
            Math.max(0.003, noiseFloorRef.current * 0.96 + rms * 0.04),
          );
        }
      }

      if (voiceActiveRef.current) {
        const silentFor = now - lastVoiceAtRef.current;
        const speakingFor = now - voiceStartedAt;
        if (silentFor >= 1200 || speakingFor >= 30000) {
          finalizeContinuousTurn();
        }
      }
    }, 50);
  }, [
    copy.continuousUnsupported,
    copy.micDenied,
    ensureAudioContext,
    finalizeContinuousTurn,
    micSupported,
    setStatusBoth,
    startContinuousRecognition,
    stopAll,
  ]);

  useEffect(() => {
    if (!continuousRef.current) return;
    intentionalRecognitionStopRef.current = true;
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    recognitionRestartRef.current = window.setTimeout(() => {
      recognitionRestartRef.current = null;
      startContinuousRecognition();
    }, 350);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const toggleContinuousListening = useCallback(() => {
    if (continuousRef.current) stopContinuousListening();
    else void startContinuousListening();
  }, [startContinuousListening, stopContinuousListening]);

  // ---- Live camera: preview + explicit still capture only ----
  const stopCamera = useCallback(() => {
    cameraStreamRef.current?.getTracks().forEach((track) => track.stop());
    cameraStreamRef.current = null;
    if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
    setCameraOn(false);
  }, []);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMessage(copy.cameraDenied);
      setStatusBoth('error');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      cameraStreamRef.current = stream;
      setCameraOn(true);
      setErrorMessage(null);
      if (statusRef.current === 'error') setStatusBoth('idle');
    } catch {
      setErrorMessage(copy.cameraDenied);
      setStatusBoth('error');
    }
  }, [copy.cameraDenied, setStatusBoth]);

  useEffect(() => {
    if (cameraOn && cameraVideoRef.current && cameraStreamRef.current) {
      cameraVideoRef.current.srcObject = cameraStreamRef.current;
    }
  }, [cameraOn]);

  const capturePhoto = useCallback(() => {
    const video = cameraVideoRef.current;
    if (!video || video.videoWidth === 0) return;
    if (attachmentsRef.current.length >= MAX_ATTACHMENTS) {
      setErrorMessage(copy.tooManyFiles);
      setStatusBoth('error');
      return;
    }
    const scale = Math.min(1, 1280 / video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;
    ctx2d.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `iris-camera-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        addFiles([file]);
        setPresenceNotice(copy.cameraCaptured);
      },
      'image/jpeg',
      0.85,
    );
  }, [addFiles, copy.cameraCaptured, copy.tooManyFiles, setStatusBoth]);

  // Release microphone, camera and audio when the section unmounts.
  useEffect(
    () => () => {
      stopContinuousListening();
      stopCamera();
      stopAll();
    },
    [stopAll, stopCamera, stopContinuousListening],
  );

  const toggleMic = useCallback(() => {
    if (continuousRef.current) {
      stopContinuousListening();
      return;
    }
    if (statusRef.current === 'listening') {
      recognitionRef.current?.stop();
      return;
    }
    // Barge-in: tapping the mic while Iris thinks/speaks interrupts her
    // and starts listening right away.
    if (statusRef.current === 'thinking' || statusRef.current === 'speaking') {
      stopAll();
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setErrorMessage(copy.micUnsupported);
      setStatusBoth('error');
      return;
    }
    ensureAudioContext();
    setErrorMessage(null);
    const recognition = new Ctor();
    recognition.lang = lang === 'es' ? 'es-MX' : 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    let finalTranscript = '';
    recognition.onresult = (event) => {
      let interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) finalTranscript += result[0].transcript;
        else interimText += result[0].transcript;
      }
      setInterim(interimText || finalTranscript);
    };
    recognition.onerror = (event) => {
      if (event.error === 'aborted' || event.error === 'no-speech') return;
      setErrorMessage(copy.micDenied);
      setStatusBoth('error');
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setInterim('');
      if (statusRef.current === 'listening') setStatusBoth('idle');
      const text = finalTranscript.trim();
      if (text) void sendMessage(text);
    };

    recognitionRef.current = recognition;
    setStatusBoth('listening');
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setErrorMessage(copy.micDenied);
      setStatusBoth('error');
    }
  }, [copy.micDenied, copy.micUnsupported, ensureAudioContext, lang, sendMessage, setStatusBoth, stopAll, stopContinuousListening]);

  const busy = status === 'thinking' || status === 'speaking';
  const orbGradient =
    status === 'listening'
      ? 'linear-gradient(137deg, #4361EE 0%, #E0AEFF 45%, #F72585 100%)'
      : status === 'error'
        ? 'linear-gradient(137deg, #7f1d1d 0%, #ef4444 55%, #f97316 100%)'
        : 'linear-gradient(137deg, #FF3D77 0%, #FFB1CE 45%, #FF9D3C 100%)';

  const selectClass =
    'w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white outline-none transition focus-visible:border-white/50 focus-visible:ring-2 focus-visible:ring-fuchsia-400/60 disabled:opacity-50 [&>option]:text-black';

  return (
    <section
      id="iris-voice"
      aria-label={copy.title}
      className="relative overflow-hidden bg-[#0A0A0B] px-6 py-16 font-sans text-white md:px-12 md:py-24"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 20% 15%, rgb(255 61 119 / 0.16), transparent 36%), radial-gradient(circle at 85% 90%, rgb(67 97 238 / 0.16), transparent 38%)',
        }}
      />
      <div className="relative mx-auto grid w-full max-w-6xl gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
        {/* Intro + orb */}
        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/50">
            {copy.eyebrow}
          </p>
          <h2 className="mt-4 text-4xl font-semibold tracking-tight md:text-6xl">{copy.title}</h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-white/65">{copy.subtitle}</p>

          <div className="relative mt-10 flex h-44 w-44 items-center justify-center" aria-hidden="true">
            {(status === 'listening' || status === 'speaking' || continuousListening) && (
              <>
                <span className="absolute inset-0 animate-ping rounded-full bg-fuchsia-500/20 motion-reduce:animate-none" />
                <span className="absolute inset-4 animate-pulse rounded-full bg-orange-400/15 motion-reduce:animate-none" />
              </>
            )}
            <div
              className={`flex h-32 w-32 items-center justify-center rounded-full shadow-[0_24px_70px_-18px_rgba(247,37,133,0.65)] transition-transform duration-500 ${
                status === 'speaking' || status === 'listening'
                  ? 'scale-110'
                  : status === 'thinking'
                    ? 'scale-95'
                    : 'scale-100'
              }`}
              style={{ background: orbGradient }}
            >
              {status === 'thinking' ? (
                <LoaderCircle className="h-12 w-12 animate-spin text-white motion-reduce:animate-none" />
              ) : status === 'speaking' ? (
                <Volume2 className="h-12 w-12 text-white" />
              ) : status === 'listening' ? (
                <Mic className="h-12 w-12 text-white" />
              ) : (
                <Waves className="h-12 w-12 text-white" />
              )}
            </div>
          </div>

          <p aria-live="polite" className="mt-6 text-sm font-medium text-white/80">
            {continuousListening && status === 'idle'
              ? copy.continuousOn
              : copy.status[status]}
            {mood && status !== 'error' ? <span className="text-white/45"> · {mood}</span> : null}
          </p>

          <div className="mt-8 w-full max-w-md text-left lg:max-w-none">
            <div className="max-w-[12rem]">
              <label htmlFor="iris-lang" className="mb-1.5 block text-xs font-medium text-white/55">
                {copy.language}
              </label>
              <select
                id="iris-lang"
                className={selectClass}
                value={lang}
                disabled={busy || status === 'listening'}
                onChange={(e) => setLang(e.target.value as Lang)}
              >
                <option value="es">Español</option>
                <option value="en">English</option>
              </select>
            </div>

            {/* Iris already has her own voice; engines are an advanced extra. */}
            <details className="group mt-4 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
              <summary className="cursor-pointer text-sm font-medium text-white/70 outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-fuchsia-400/70">
                {copy.advancedVoice}
              </summary>
              <p className="mt-2 text-xs leading-relaxed text-white/45">{copy.primaryVoiceNote}</p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="iris-engine" className="mb-1.5 block text-xs font-medium text-white/55">
                    {copy.engine}
                  </label>
                  <select
                    id="iris-engine"
                    className={selectClass}
                    value={engineKey}
                    disabled={busy || status === 'listening'}
                    onChange={(e) => setEngineKey(e.target.value)}
                  >
                    {engines.map((e) => (
                      <option key={e.key} value={e.key}>
                        {e.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="iris-voice" className="mb-1.5 block text-xs font-medium text-white/55">
                    {copy.voice}
                  </label>
                  <select
                    id="iris-voice"
                    className={selectClass}
                    value={voice}
                    disabled={busy || status === 'listening'}
                    onChange={(e) => setVoice(e.target.value)}
                  >
                    {voiceOptions.map((v) => (
                      <option key={v} value={v}>
                        {v.split(' - ')[0]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </details>
          </div>

          {/* Private local memory */}
          <div className="mt-8 w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.04] p-4 text-left backdrop-blur lg:max-w-none md:p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Brain className="h-4 w-4 text-fuchsia-300" aria-hidden="true" />
              {copy.memoryTitle}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-white/50">{copy.memoryPrivacy}</p>

            {memoryNotice && (
              <p aria-live="polite" className="mt-3 rounded-xl border border-fuchsia-400/25 bg-fuchsia-500/10 px-3 py-2 text-xs leading-relaxed text-fuchsia-100">
                {memoryNotice}
              </p>
            )}

            {memories.length === 0 ? (
              <p className="mt-3 text-sm text-white/45">{copy.memoryEmpty}</p>
            ) : (
              <ul className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1" aria-label={copy.memoryTitle}>
                {memories.map((memory) => (
                  <li
                    key={memory.id}
                    className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug text-white/90">{memory.text}</p>
                      <p className="mt-0.5 text-[11px] text-white/40">
                        {copy.memorySource[memory.source]}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteMemory(memory.id)}
                      aria-label={`${copy.memoryDelete}: ${memory.text}`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/60 transition hover:bg-red-500/20 hover:text-red-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300/70"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <form
              className="mt-3 flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void addMemoryManually();
              }}
            >
              <label htmlFor="iris-memory-input" className="sr-only">
                {copy.memoryPlaceholder}
              </label>
              <input
                id="iris-memory-input"
                value={memoryInput}
                maxLength={280}
                placeholder={copy.memoryPlaceholder}
                onChange={(e) => setMemoryInput(e.target.value)}
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/35 outline-none transition focus-visible:border-white/50 focus-visible:ring-2 focus-visible:ring-fuchsia-400/60"
              />
              <button
                type="submit"
                disabled={!memoryInput.trim()}
                aria-label={copy.memoryAdd}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/70 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ background: 'linear-gradient(137deg, #FF3D77 0%, #FF9D3C 100%)' }}
              >
                <Plus className="h-5 w-5" aria-hidden="true" />
              </button>
            </form>

            {memories.length > 0 && (
              <button
                type="button"
                onClick={() => void deleteAllMemories()}
                className="mt-3 text-xs font-medium text-red-300/90 underline-offset-4 transition hover:text-red-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300/70"
              >
                {copy.memoryDeleteAll}
              </button>
            )}
          </div>
        </div>

        {/* Conversation panel */}
        <div className="flex min-h-[480px] flex-col rounded-3xl border border-white/10 bg-white/[0.04] p-4 shadow-[0_30px_90px_-30px_rgba(0,0,0,0.9)] backdrop-blur md:p-6">
          <div
            ref={logRef}
            role="log"
            aria-label={copy.title}
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto pr-1"
          >
            {messages.length === 0 && !streamingReply && !interim && (
              <div className="flex h-full flex-col items-center justify-center gap-5 py-10 text-center">
                <p className="text-sm text-white/45">{copy.emptyHint}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {copy.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void sendMessage(suggestion)}
                      className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-white/80 transition hover:border-white/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/70"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={`${index}-${message.role}`}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    message.role === 'user'
                      ? 'rounded-br-md bg-gradient-to-br from-[#FF3D77] to-[#FF9D3C] text-white'
                      : 'rounded-bl-md border border-white/10 bg-white/[0.07] text-white/90'
                  }`}
                >
                  <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider opacity-60">
                    {message.role === 'user' ? copy.you : copy.iris}
                  </span>
                  {message.text}
                </div>
              </div>
            ))}

            {interim && (
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-md border border-dashed border-white/30 px-4 py-3 text-sm italic text-white/70">
                  {interim}
                </div>
              </div>
            )}

            {streamingReply && (
              <div className="flex justify-start">
                <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.07] px-4 py-3 text-sm leading-relaxed text-white/90">
                  <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider opacity-60">
                    {copy.iris}
                  </span>
                  {streamingReply}
                </div>
              </div>
            )}

            {videoUpload && (
              <div aria-live="polite" className="max-w-[85%]">
                <p className="flex items-center gap-2 text-sm text-white/60">
                  <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  {videoUpload.stage === 'uploading'
                    ? copy.uploadingVideo(videoUpload.percent)
                    : videoUpload.stage === 'processing'
                      ? copy.processingVideo
                      : copy.watchingVideo}
                </p>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={videoUpload.percent}
                  aria-label={copy.uploadingVideo(videoUpload.percent)}
                  className="mt-2 h-1.5 w-56 max-w-full overflow-hidden rounded-full bg-white/10"
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${videoUpload.percent}%`,
                      background: 'linear-gradient(137deg, #FF3D77 0%, #FF9D3C 100%)',
                    }}
                  />
                </div>
              </div>
            )}

            {status === 'thinking' && !streamingReply && !videoUpload && (
              <p className="flex items-center gap-2 text-sm text-white/50">
                <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                {copy.status.thinking}
              </p>
            )}
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm leading-relaxed text-red-100"
            >
              {errorMessage}
            </p>
          )}
          {!micSupported && !errorMessage && (
            <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-white/60">
              {copy.micUnsupported}
            </p>
          )}


          {/* Live presence: continuous listening + camera (both opt-in) */}
          <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleContinuousListening}
                aria-pressed={continuousListening}
                aria-label={continuousListening ? copy.continuousStop : copy.continuousStart}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/70 ${
                  continuousListening
                    ? 'border-fuchsia-400/60 bg-fuchsia-500/25 text-white'
                    : 'border-white/15 bg-white/5 text-white/85 hover:border-white/40 hover:text-white'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full ${
                    continuousListening ? 'animate-pulse bg-red-400 motion-reduce:animate-none' : 'bg-white/35'
                  }`}
                />
                <Ear className="h-4 w-4" aria-hidden="true" />
                {continuousListening ? copy.continuousStop : copy.continuousStart}
              </button>
              <button
                type="button"
                onClick={() => (cameraOn ? stopCamera() : void startCamera())}
                aria-pressed={cameraOn}
                aria-label={cameraOn ? copy.cameraStop : copy.cameraStart}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/70 ${
                  cameraOn
                    ? 'border-fuchsia-400/60 bg-fuchsia-500/25 text-white'
                    : 'border-white/15 bg-white/5 text-white/85 hover:border-white/40 hover:text-white'
                }`}
              >
                {cameraOn ? (
                  <CameraOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Camera className="h-4 w-4" aria-hidden="true" />
                )}
                {cameraOn ? copy.cameraStop : copy.cameraStart}
              </button>
            </div>
            <p aria-live="polite" className="mt-2 text-xs leading-relaxed text-white/50">
              {continuousListening ? copy.continuousOn : copy.continuousOff}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-white/40">{copy.cameraHint}</p>
            {presenceNotice && (
              <p aria-live="polite" className="mt-2 rounded-xl border border-fuchsia-400/25 bg-fuchsia-500/10 px-3 py-2 text-xs leading-relaxed text-fuchsia-100">
                {presenceNotice}
              </p>
            )}
            {cameraOn && (
              <div className="mt-3">
                <video
                  ref={cameraVideoRef}
                  autoPlay
                  muted
                  playsInline
                  aria-label={copy.cameraStart}
                  className="aspect-video w-full rounded-2xl border border-white/12 bg-black object-cover"
                />
                <button
                  type="button"
                  onClick={capturePhoto}
                  className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/70"
                  style={{ background: 'linear-gradient(137deg, #FF3D77 0%, #FF9D3C 100%)' }}
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  {copy.cameraCapture}
                </button>
              </div>
            )}
          </div>

          {/* Attachments: image / video / document vision */}
          <div className="mt-4">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.mov,application/pdf,text/plain,text/markdown,.txt,.md"
              className="sr-only"
              aria-label={copy.attach}
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={pendingAttachments.length >= MAX_ATTACHMENTS}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-white/85 transition hover:border-white/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/70 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Paperclip className="h-4 w-4" aria-hidden="true" />
                {copy.attach}
              </button>
              <span className="text-xs text-white/40">{copy.attachHint}</span>
            </div>

            {pendingAttachments.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-3" aria-label={copy.attached}>
                {pendingAttachments.map((attachment) => (
                  <li
                    key={attachment.id}
                    className="relative w-28 overflow-hidden rounded-2xl border border-white/12 bg-white/[0.05]"
                  >
                    {attachment.kind === 'image' && attachment.previewUrl ? (
                      <img
                        src={attachment.previewUrl}
                        alt={attachment.file.name}
                        className="h-20 w-full object-cover"
                      />
                    ) : attachment.kind === 'video' && attachment.previewUrl ? (
                      <video
                        src={attachment.previewUrl}
                        muted
                        playsInline
                        preload="metadata"
                        aria-label={attachment.file.name}
                        className="h-20 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-full items-center justify-center text-white/60">
                        {attachment.kind === 'video' ? (
                          <Film className="h-8 w-8" aria-hidden="true" />
                        ) : attachment.kind === 'image' ? (
                          <ImageIcon className="h-8 w-8" aria-hidden="true" />
                        ) : (
                          <FileText className="h-8 w-8" aria-hidden="true" />
                        )}
                      </div>
                    )}
                    <p className="truncate px-2 py-1.5 text-[11px] text-white/65" title={attachment.file.name}>
                      {attachment.file.name}
                    </p>
                    {attachment.largeVideo && (
                      <p className="px-2 pb-1.5 text-[10px] font-medium uppercase tracking-wide text-fuchsia-200/80">
                        {copy.largeVideoBadge}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => removeAttachment(attachment.id)}
                      aria-label={`${copy.removeAttachment}: ${attachment.file.name}`}
                      className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/65 text-white transition hover:bg-black/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/80"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {busy && <p className="mt-2 text-xs text-white/40">{copy.interruptHint}</p>}
          </div>

          <form
            className="mt-4 flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const text = input;
              setInput('');
              void sendMessage(text);
            }}
          >
            <button
              type="button"
              onClick={toggleMic}
              disabled={!micSupported}
              aria-label={status === 'listening' ? copy.micStop : copy.micStart}
              aria-pressed={status === 'listening'}
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/70 disabled:cursor-not-allowed disabled:opacity-40 ${
                status === 'listening'
                  ? 'border-fuchsia-400/60 bg-fuchsia-500/25 text-white'
                  : 'border-white/15 bg-white/5 text-white/85 hover:border-white/40 hover:text-white'
              }`}
            >
              <Mic className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="flex-1">
              <label htmlFor="iris-input" className="sr-only">
                {copy.placeholder}
              </label>
              <textarea
                id="iris-input"
                value={input}
                maxLength={400}
                rows={1}
                placeholder={copy.placeholder}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    const text = input;
                    setInput('');
                    void sendMessage(text);
                  }
                }}
                className="max-h-28 min-h-12 w-full resize-none rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/35 outline-none transition focus-visible:border-white/50 focus-visible:ring-2 focus-visible:ring-fuchsia-400/60 disabled:opacity-50"
              />
              <p className="mt-1 text-right text-[11px] text-white/35" aria-hidden="true">
                {input.length}/400 {copy.chars}
              </p>
            </div>

            {(busy || status === 'listening') && (
              <button
                type="button"
                onClick={() => stopAll()}
                aria-label={copy.stop}
                className="flex h-12 w-11 shrink-0 items-center justify-center rounded-full bg-red-500/90 text-white transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300/80 sm:w-12"
              >
                <Square className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            <button
              type="submit"
              disabled={!input.trim() && pendingAttachments.length === 0}
              aria-label={copy.send}
              className="flex h-12 w-11 shrink-0 items-center justify-center rounded-full text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/70 disabled:cursor-not-allowed disabled:opacity-40 sm:w-12"
              style={{ background: 'linear-gradient(137deg, #FF3D77 0%, #FF9D3C 100%)' }}
            >
              <Send className="h-5 w-5" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
