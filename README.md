# Iris — Tu compañera de voz y visión

Iris es una agente amena y amigable con voz y visión: escucha por micrófono
(o texto), razona rápidamente con Gemini y responde con voz neuronal en
tiempo real. Puedes interrumpirla hablando o escribiendo de nuevo
(barge-in), y compartirle imágenes, documentos o videos cortos para que te
dé su apreciación.

## Requisitos

- [Bun](https://bun.sh) (o Node.js 20+ con npm)
- Una clave de Gemini en `.env` (ver `.env.example`):

```bash
cp .env.example .env
# Edita .env y pon tu GEMINI_API_KEY real. Nunca subas .env al repositorio.
```

Sin `GEMINI_API_KEY` la interfaz carga y los selectores funcionan, pero Iris
mostrará un error claro al intentar responder.

## Ejecutar

Arranque en un solo comando (compila interfaz + servidor y arranca en
producción en <http://localhost:3000>):

```bash
bun install
cp .env.example .env   # pon tu GEMINI_API_KEY real; nunca subas .env
bun run doctor         # revisión de salud en español, sin mostrar la clave
bun run iris           # compila y despierta a Iris
```

Con npm: `npm install`, `npm run doctor`, `npm run iris`.

Para la prueba en vivo paso a paso (voz, escucha continua, visión, cámara,
alma y memoria), sigue la lista pensada para Alcides:
[**PRUEBA_IRIS.md**](PRUEBA_IRIS.md).

Otros comandos:

```bash
bun run dev        # desarrollo con Vite (servidor + interfaz, puerto 3000)
bun run build      # compila frontend (dist/) y servidor (dist/server.mjs)
bun run start      # producción: node dist/server.mjs (requiere build previo)
bun run doctor     # Node/Bun, .env y clave (sí/no), puerto y build
```

Salud en vivo: `GET /api/iris/health` dice si el servidor vive, si la clave
de Gemini está configurada (sí/no, nunca el valor), la voz principal y si
memoria/métricas están disponibles localmente.

Verificación:

```bash
bun run lint       # tsc --noEmit
bun run build      # build de producción (frontend + servidor)
bun run test       # pruebas offline (sin secretos ni red)
```

## Cómo funciona

- **Frontend** (`src/components/IrisVoiceSection.tsx`): experiencia de voz
  integrada en la página principal. Entrada de texto, micrófono con Web
  Speech API (con fallback a texto), estados escucha/pensando/hablando,
  transcripción en vivo, reproducción en cola del audio en streaming,
  botón de detener, interrupción (barge-in) al hablar/escribir de nuevo,
  selector de idioma (motor/voz plegados como opción avanzada),
  adjuntos con vista previa, escucha
  continua opt-in con VAD y cámara en vivo con captura explícita de foto.
- **Backend** (`server.ts`, Express):
  - `GET /api/iris/health` — salud sin secretos: clave configurada (sí/no),
    voz principal y disponibilidad local de memoria/métricas.
  - `GET /api/iris/spaces` — catálogo de motores y voces.
  - `POST /api/iris/stream` — NDJSON en streaming: eventos `delta`,
    `thought`, `pcm` (PCM16LE mono, 16 kHz), `audio` (archivo codificado
    en base64), `done` y `error`. Acepta `prompt`, `lang` (`es`/`en`),
    `engine`, `voice`, `history` y `attachments`.
  - `POST /api/iris/think` y `POST /api/iris/voice` — endpoints previos de
    conversación y síntesis.
- **Una sola voz principal**: Iris suena siempre como Iris. Su voz es
  **Dalia (es-MX)** en español y **Ava Multilingual (en-US)** en inglés,
  vía Edge-TTS: español nativo, cálido y cercano, rápido y consistente
  incluso si falta la clave de Gemini. La interfaz no obliga a pensar en
  motores; el selector de motor/voz vive plegado como «Voz avanzada
  (opcional)». Gemini TTS, Supertonic-66M, Qwen3-TTS y Chatterbox quedan
  como opciones avanzadas y respaldos automáticos invisibles, mapeados a
  su voz femenina cálida más cercana por idioma para que un fallback no
  cambie la identidad de Iris. El catálogo `GET /api/iris/spaces` expone
  esta voz en `primaryVoice`.
- **Presentación**: la home es el hogar de Iris —hablar con ella es el
  primer pantallazo— seguida de una sección breve y honesta de qué puede
  hacer (escuchar, ver, recordar) y de privacidad. Las secciones
  genéricas de plantilla ya no forman parte del flujo principal; sus
  componentes quedan en el repo por si se quieren recuperar. El
  `index.html` heredado (una página estática completa en inglés que se
  mostraba antes que React) se redujo a una cáscara mínima en español,
  así que Iris es de verdad el primer pantallazo; la versión anterior
  sigue en el historial de git.

## Adjuntos y visión

Hasta 3 archivos por mensaje, validados en cliente y servidor:

| Tipo | Formatos | Tamaño máximo |
| --- | --- | --- |
| Imagen | PNG, JPEG, WebP, GIF | 4 MB |
| Video corto | MP4, WebM, MOV | 14 MB (inline) |
| Video grande | MP4, WebM, MOV | 100 MB por defecto (Files API) |
| Documento | PDF | 12 MB |
| Texto | .txt, .md (se extrae en el cliente) | 2 MB |

Las imágenes, videos y PDFs se envían a Gemini como datos inline
(multimodal), con un total máximo de 16 MB por mensaje. Son límites
conservadores a propósito: el navegador envía base64 dentro del JSON, así
que cada MB extra se paga en subida, memoria del servidor y costo del
proveedor. El texto extraído se incluye en el contexto; si el documento es
muy largo, Iris recibe un **extracto transparente** (inicio y final, hasta
48.000 caracteres) marcado como extracto, y sabe que no lo leyó completo.

**Video grande / Files API:** un video de más de 14 MB (uno por turno,
hasta 100 MB por defecto, ajustable con `IRIS_LARGE_VIDEO_MAX_MB`) ya no
viaja como base64 en JSON: el navegador lo sube en streaming por
multipart a `POST /api/iris/video` con barra de progreso, el servidor lo
guarda en un archivo temporal local fuera de git (`data/uploads/`),
lo sube con la Files API de Gemini (`ai.files.upload`), espera a que esté
`ACTIVE` con timeout y sondeo acotado, lo referencia por URI en el mismo
turno de conversación («Iris está mirando tu video…») y al terminar borra
el archivo remoto (`ai.files.delete`) y el temporal local, también en
error o interrupción. Sin `GEMINI_API_KEY` el endpoint valida tipo y
tamaño, **no guarda nada** y responde un 503 claro en español. Los
errores de tipo (400), tamaño (413) y proveedor son en español y nunca
filtran la clave ni rutas locales. Falta probarlo en vivo con una clave
real: la subida, la espera `ACTIVE` y el borrado remoto están
implementados contra la API del SDK instalado, pero aún no verificados
de extremo a extremo.

## Presencia viva: escucha continua y cámara

Ambas son **opt-in** y se pueden apagar en cualquier momento; la interfaz
muestra claramente cuándo están activas.

- **Escucha continua**: al activarla, Iris escucha con el micrófono
  (cancelación de eco, supresión de ruido y ganancia automática cuando el
  navegador lo permite), detecta tu voz con un VAD ligero en el cliente
  (umbral adaptativo al ruido de fondo) y envía el turno al detectar tu
  silencio. Si hablas mientras Iris piensa o responde, la interrumpe
  (barge-in por voz) y te escucha. Para evitar que se interrumpa con su
  propio eco, mientras habla exige un umbral más alto y una breve gracia
  al empezar su audio; aun así, con altavoces a volumen alto puede haber
  falsos positivos ocasionales: usar audífonos lo reduce casi a cero.
- **Cámara**: vista previa en vivo y botón para capturar una foto. Iris
  **no graba ni recibe video continuo**: solo ve el fotograma que captures
  explícitamente, que viaja como imagen adjunta por el flujo de visión
  existente. Al apagar la cámara se libera el stream.

## Notas

- El reconocimiento de voz depende del navegador (Chrome/Edge lo soportan;
  en otros navegadores se usa el cuadro de texto). Sin reconocimiento, la
  escucha continua se degrada con un mensaje claro y el modo texto/toque
  sigue funcionando.
- La respuesta hablada es breve a propósito para que la conversación se
  sienta rápida; con adjuntos Iris se extiende un poco más.

## El alma de Iris

[`IRIS_SOUL.md`](IRIS_SOUL.md) es la fuente única de su personalidad:
quién es, sus valores, tono, humor, cómo saluda y acompaña, cómo usa su
memoria, cómo aprecia imágenes/documentos/videos y sus límites. El
servidor carga el bloque marcado de ese documento y lo inyecta en los
prompts de `/api/iris/stream` y `/api/iris/think`, así que editar el alma
cambia cómo se comporta Iris sin tocar código.

Dirección del proyecto: Iris primero es una **compañera personal** que
convive, recuerda y conecta; cuando esa base esté madura, se replicará
como asistente para negocios manteniendo la misma calidez.

## Memoria privada

Iris recuerda lo durable: tu nombre, gustos, preferencias y proyectos,
además de lo que le pidas explícitamente con «recuerda que…». Hay dos vías:

- **Conservadora** (siempre, sin clave): patrones transparentes en el
  servidor guardan frases durables en primera persona y la interfaz avisa.
- **Inteligente** (opcional, con `GEMINI_API_KEY`): tras responder, una
  llamada ligera y asíncrona al modelo propone como máximo 2 recuerdos
  durables de tus propias palabras. No bloquea ni retrasa su voz, no guarda
  transcripciones ni contenido de adjuntos, y el servidor re-valida cada
  propuesta con las mismas reglas de sensibles, duplicados y límites; lo
  inválido se descarta en silencio. La interfaz muestra «Iris está
  recordando…» y refresca el panel. Se apaga con `IRIS_SMART_MEMORY=0`;
  sin clave, el comportamiento conservador sigue igual. Ojo de privacidad:
  tu mensaje ya viaja a Gemini para la respuesta, y la extracción lo envía
  una segunda vez; por eso es desactivable.

- **Dónde vive:** en un archivo local `data/iris-memory.json`, ignorado
  por git. Nunca se sube a GitHub ni a ningún servicio; solo se inyectan
  los recuerdos relevantes en el prompt de cada conversación.
- **Qué no guarda:** claves, contraseñas, documentos de identidad, datos
  bancarios ni detalles de salud, aunque se lo pidas.
- **Límites:** máximo 200 recuerdos de 280 caracteres.
- **Control total:** en el panel «Lo que Iris recuerda de ti» puedes ver
  cada recuerdo, añadir uno manualmente, borrar uno o borrar toda la
  memoria. También por API: `GET/POST /api/iris/memory`,
  `DELETE /api/iris/memory/:id` y `DELETE /api/iris/memory`.
- **Borrarla a mano:** elimina el archivo `data/iris-memory.json` con el
  servidor detenido.

Sin `GEMINI_API_KEY` la memoria igual funciona (guardar, listar y borrar);
lo que no se puede verificar sin clave es la conversación de extremo a
extremo usando esos recuerdos.

## Endurecimiento: límites, seguridad, costos y pruebas

Iris está pensada primero como compañera personal local, y esta fase la
protege para que pueda crecer sin sustos:

- **Límites de uso por IP**: los endpoints de conversación
  (`/api/iris/stream`, `/think`, `/voice`) admiten por defecto 30
  solicitudes por minuto y los de memoria/métricas 60. Al excederlos, el
  servidor responde `429` en español con cabeceras `RateLimit-*` y
  `Retry-After`. Se ajustan con `IRIS_RATE_LIMIT_WINDOW_MS`,
  `IRIS_RATE_LIMIT_MAX` e `IRIS_MEMORY_RATE_LIMIT_MAX` en `.env`.
  Los límites de tamaño de adjuntos (ver arriba) y de cuerpo JSON (24 MB, para el base64 de los adjuntos)
  se mantienen, y las llamadas externas tienen timeout
  (`IRIS_EXTERNAL_TIMEOUT_MS`, 30 s por defecto; los motores de voz de
  Hugging Face ya tenían el suyo). El catálogo de motores se cachea
  5 minutos para no golpear la API de Hugging Face en cada carga.
- **Protección**: cabeceras de seguridad básicas (`nosniff`,
  `Referrer-Policy`, `Permissions-Policy` con micrófono/cámara solo para
  Iris y CSP en producción), peticiones de navegador solo desde el mismo
  origen, POST solo con JSON, y errores públicos en español sin rutas
  locales, stack traces ni claves. La clave de Gemini vive **solo** en el
  `.env` del servidor (ignorado por git); nunca va al frontend ni a las
  respuestas.
- **Memoria y métricas privadas**: los endpoints de memoria y el resumen
  de métricas solo responden desde la propia máquina (loopback). Si algún
  día Iris se expone fuera, hay que poner autenticación real antes de
  activar `IRIS_ALLOW_REMOTE_MEMORY=1`; y si va detrás de un proxy de
  confianza, `IRIS_TRUST_PROXY=1` para que los límites vean la IP real.
- **Costos y observabilidad local**: cada turno deja una línea en
  `data/iris-metrics.jsonl` (ignorado por git, rota a los 5 MB) con
  latencia total, hasta el primer texto y hasta el primer audio, motor,
  si hubo fallback, tamaño de adjuntos y código de error. **Nunca** guarda
  texto de conversaciones ni audio, y no hay analítica externa. El resumen
  se consulta en `GET /api/iris/metrics/summary` (solo local) y se puede
  apagar con `IRIS_METRICS_ENABLED=0`.
- **Pruebas automáticas**: `bun run test` corre una suite rápida y offline
  (sin secretos ni red) sobre la lógica pura de `iris-core.ts`: extracción
  y rechazo de memoria sensible, validación de adjuntos, rate limiter,
  voz principal, parseo del alma, origen/loopback, errores seguros y
  resumen de métricas.
