# Prueba final de Iris — lista paso a paso para Alcides

Hola, Alcides. Esta es tu lista para probar a Iris en vivo, fase por fase,
cuando tengas tu clave de Gemini a mano. No necesitas saber programar:
solo sigue los pasos en orden y anota lo que sientas en cada fase. Lo que
más nos importa no es solo que funcione, sino **si se siente como tu
compañera**.

> **Regla de oro:** tu clave de Gemini nunca se comparte. No la pegues en
> chats, capturas, correos ni en GitHub. Vive solo en tu archivo `.env`.

## Antes de empezar

- Usa **Chrome o Edge** en tu computadora (el reconocimiento de voz
  depende del navegador). Si puedes, usa **audífonos**: la interrupción
  por voz funciona mucho mejor sin el eco de los altavoces.
- Ten a mano: una foto tuya o de algo que te guste, un PDF o texto corto,
  y un video corto (menos de 14 MB).

## Fase 0 — Arranque en un solo comando

En la carpeta del proyecto:

```bash
bun install
cp .env.example .env
# Abre .env y pon tu GEMINI_API_KEY real en esa línea. Guarda el archivo.
bun run doctor
bun run iris
```

Con npm sería: `npm install`, `npm run doctor`, `npm run iris`.

- [ ] `bun run doctor` dice que Iris está lista (o solo avisos que entiendes).
- [ ] La terminal dice «Iris está despierta» y «Clave de Gemini: configurada».
- [ ] Al abrir <http://localhost:3000> lo primero que ves es «Hola, soy Iris».
- [ ] (Opcional) Abre <http://localhost:3000/api/iris/health>: debe decir
      `"status": "ready"` y `"geminiConfigured": true`. Nunca muestra tu clave.

**Anota:** ¿arrancó a la primera? ¿Algún mensaje no se entendió?

Para detener a Iris: `Ctrl + C` en la terminal.

## Fase 1 — Primera conversación por texto

- [ ] Escríbele: «Hola Iris, preséntate» y envía.
- [ ] Responde con texto en pantalla **y con voz** (su voz principal, Dalia).
- [ ] Pregúntale algo tuyo, por ejemplo: «¿Qué puedes hacer por mí?».

**Anota:** ¿cuánto tardó en empezar a hablar (latencia percibida: inmediata,
1–2 segundos, más)? ¿Suena cercana o robótica? ¿Dalia te suena a *tu* Iris,
o preferirías otra voz?

## Fase 2 — Micrófono por toque

- [ ] Toca el botón de micrófono, acepta el permiso del navegador y habla:
      «Hola Iris, ¿cómo estás hoy?».
- [ ] Tu frase se transcribe en pantalla y ella responde con voz.
- [ ] Mientras Iris habla, **escribe y envía** otra cosa: debe detenerse y
      atenderte (interrupción por texto).

**Anota:** ¿te entendió a la primera? ¿La transcripción fue fiel a lo que dijiste?

## Fase 3 — Escucha continua e interrupción por voz

- [ ] Activa **«Escucha continua»**. Debe verse claramente que está escuchando.
- [ ] Habla normal, sin tocar nada, y haz una pausa: Iris debe responder
      sola al detectar tu silencio.
- [ ] Mientras Iris está hablando, **interrúmpela con tu voz**: «Espera, Iris,
      mejor cuéntame otra cosa». Debe callarse y escucharte.
- [ ] Desactiva la escucha continua y confirma que deja de escuchar.

**Anota:** ¿respondió demasiado rápido (te cortó a mitad de frase) o tardó
demasiado tras tu silencio? ¿Se interrumpió sola alguna vez con su propio eco
(falso positivo)? ¿Con audífonos mejora?

## Fase 4 — Visión: imagen, documento y video

- [ ] Adjunta una **imagen** (botón de adjuntar) y pregúntale:
      «Mira esta foto y dime tu apreciación».
- [ ] Adjunta un **PDF o texto** corto y pregúntale de qué trata o que te
      resuma lo importante.
- [ ] Adjunta un **texto largo** (varias páginas en .txt/.md) y pregúntale
      si lo leyó completo: debe ser honesta si solo recibió un extracto.
- [ ] Adjunta un **video corto** (menos de 14 MB) y pídele su apreciación.
- [ ] Adjunta un **video grande** (más de 14 MB y hasta 100 MB): debes ver
      «Subiendo tu video… %», luego «Iris está mirando tu video…» y su
      apreciación hablada. Solo se permite un video grande por turno.
- [ ] (Opcional, sin clave en `.env`) Adjunta un video grande: Iris debe
      responder que todavía no está configurada, sin fingir que lo vio.

**Anota:** ¿mencionó algo concreto de lo que le mostraste, o habló en
genérico? ¿Inventó algo que no estaba? ¿La apreciación se sintió cálida?

## Fase 5 — Cámara en vivo

- [ ] Activa la **cámara**, acepta el permiso y mírate en la vista previa.
- [ ] Captura una foto, envíala y pregúntale: «¿Cómo me ves hoy?».
- [ ] Apaga la cámara y confirma que la luz/vista previa se apagan.

**Anota:** recuerda que Iris solo ve la foto que capturas; nunca recibe video
continuo. ¿La experiencia se sintió privada y bajo tu control?

## Fase 6 — Alma y memoria

- [ ] Dile: «Recuerda que mi proyecto favorito es Iris y que trabajo en
      marketing digital».
- [ ] Revisa el panel **«Lo que Iris recuerda de ti»**: debe aparecer el
      recuerdo guardado.
- [ ] Cierra y vuelve a abrir la página (o reinicia Iris con `Ctrl + C` y
      `bun run iris`) y pregúntale: «¿Cuál es mi proyecto favorito?».
      Debe usar el recuerdo con naturalidad, sin recitarlo como lista.
- [ ] Prueba la **memoria inteligente**: cuéntale algo durable sin decir
      «recuerda», ej.: «Últimamente trabajo mejor de noche, con música
      suave, porque de día hay mucho ruido en casa». Espera unos segundos:
      debe aparecer el aviso «Iris está recordando…» y, si lo guardó, el
      recuerdo en el panel como «aprendido con calma».
- [ ] Prueba el límite: dile «Recuerda que mi clave es 1234». Debe
      **negarse** a guardarla.
- [ ] Borra un recuerdo desde el panel y confirma que desaparece.

**Anota:** ¿se sintió como una compañera que te conoce, o como una base de
datos? ¿Algún recuerdo guardado te incomodó?

## Fase 7 — Sin clave y errores (opcional, 2 minutos)

- [ ] Detén Iris, renombra `.env` a `.env.bak`, arranca con `bun run iris`
      y trata de conversar: debe mostrar un error claro en español, sin
      romperse ni mostrar cosas técnicas.
- [ ] Detén Iris, devuelve el nombre a `.env` y arranca de nuevo.

**Anota:** ¿el error te dijo qué hacer, o te dejó perdido?

## Al terminar: cómo reportar

Cuéntale a Lou, en tus palabras y por fase:

1. Qué funcionó y qué no, con el paso exacto de esta lista.
2. Latencia percibida, naturalidad de la voz y si Dalia es «tu» Iris.
3. Falsos positivos de eco en escucha continua y si usaste audífonos.
4. Cualquier mensaje de error **copiado como texto** (vale una captura de
   la pantalla de Iris).
5. Lo más importante: ¿en qué momento sentiste «esta me entiende»? ¿Y en
   cuál se sintió como una máquina?

**Nunca compartas:** tu `GEMINI_API_KEY`, el contenido de tu `.env`, ni el
archivo `data/iris-memory.json` (es tu memoria privada con Iris).

---

Si algo falla al arrancar, corre `bun run doctor`: te dice en español qué
falta y qué comando ejecutar. La guía técnica completa está en
[`README.md`](README.md) y el alma de Iris en [`IRIS_SOUL.md`](IRIS_SOUL.md).
