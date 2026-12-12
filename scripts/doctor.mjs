// Revisión de salud de Iris antes de la prueba final.
// Uso: bun run doctor   (o: npm run doctor)
// Nunca muestra el valor de la clave; solo dice si está configurada.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
let warnings = 0;

const ok = (msg) => console.log(`  ✓ ${msg}`);
const warn = (msg) => {
  warnings += 1;
  console.log(`  ⚠ ${msg}`);
};
const fail = (msg) => {
  failures += 1;
  console.log(`  ✗ ${msg}`);
};

console.log("Revisión de Iris\n");

// --- Runtime ---------------------------------------------------------------
const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor >= 20) ok(`Node.js ${process.versions.node}`);
else fail(`Node.js ${process.versions.node} es muy viejo; Iris necesita Node 20 o más nuevo.`);

try {
  const bun = execFileSync("bun", ["--version"], { encoding: "utf8", timeout: 5000 }).trim();
  ok(`Bun ${bun}`);
} catch {
  console.log("  · Bun no encontrado (opcional: puedes usar npm).");
}

// --- Dependencias y alma ---------------------------------------------------
if (fs.existsSync(path.join(root, "node_modules"))) ok("Dependencias instaladas (node_modules).");
else fail("Faltan las dependencias. Ejecuta: bun install   (o: npm install)");

if (fs.existsSync(path.join(root, "IRIS_SOUL.md"))) ok("Alma de Iris presente (IRIS_SOUL.md).");
else warn("No encontré IRIS_SOUL.md; Iris usará su alma de respaldo embebida.");

// --- .env y clave (sin mostrarla jamás) ------------------------------------
function readEnvFile() {
  try {
    const raw = fs.readFileSync(path.join(root, ".env"), "utf8");
    const values = {};
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (match) values[match[1]] = match[2].replace(/^['"]|['"]$/g, "").trim();
    }
    return values;
  } catch {
    return null;
  }
}

function keyLooksConfigured(value) {
  const v = (value ?? "").trim();
  if (v.length < 8) return false;
  const lower = v.toLowerCase();
  if (["my_gemini_api_key", "your_gemini_api_key", "changeme", "placeholder"].some((p) => lower.includes(p))) return false;
  return !/^x+$/.test(lower) && !v.startsWith("<");
}

const env = readEnvFile();
if (!env) {
  warn("No existe el archivo .env. Créalo con: cp .env.example .env  y pon tu GEMINI_API_KEY.");
} else if (keyLooksConfigured(env.GEMINI_API_KEY) || keyLooksConfigured(process.env.GEMINI_API_KEY)) {
  ok("GEMINI_API_KEY configurada en .env (no se muestra su valor).");
} else {
  warn("GEMINI_API_KEY falta o sigue siendo el marcador de ejemplo. Edita .env y pon tu clave real; sin ella Iris carga pero no puede conversar.");
}

// --- Build de producción ---------------------------------------------------
const hasFrontend = fs.existsSync(path.join(root, "dist", "index.html"));
const hasServer = fs.existsSync(path.join(root, "dist", "server.mjs"));
if (hasFrontend && hasServer) ok("Build de producción presente (dist/ + dist/server.mjs).");
else warn("Aún no hay build completo. `bun run iris` compila y arranca en un solo comando.");

// --- Puerto libre ----------------------------------------------------------
const port = Number(process.env.PORT || env?.PORT) || 3000;
await new Promise((resolve) => {
  const probe = net.createServer();
  probe.once("error", (err) => {
    if (err.code === "EADDRINUSE") {
      fail(`El puerto ${port} ya está ocupado. ¿Iris ya está corriendo? Revisa http://localhost:${port}/api/iris/health o arranca con otro puerto: PORT=3001 bun run iris`);
    } else {
      warn(`No pude comprobar el puerto ${port} (${err.code ?? "error"}).`);
    }
    resolve();
  });
  probe.listen(port, "127.0.0.1", () => {
    probe.close(() => {
      ok(`Puerto ${port} libre.`);
      resolve();
    });
  });
});

// --- Veredicto -------------------------------------------------------------
console.log("");
if (failures > 0) {
  console.log(`Iris aún no está lista: ${failures} problema(s) por resolver arriba.`);
  process.exit(1);
}
if (warnings > 0) {
  console.log(`Iris puede arrancar, con ${warnings} aviso(s) arriba. Arranque en un comando: bun run iris`);
  console.log(`Luego abre http://localhost:${port} y sigue la lista de PRUEBA_IRIS.md`);
} else {
  console.log("Iris está lista. Arranque en un comando: bun run iris");
  console.log(`Luego abre http://localhost:${port} y sigue la lista de PRUEBA_IRIS.md`);
}
