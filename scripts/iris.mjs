// Arranque de Iris en un solo comando: compila frontend + servidor y
// arranca en producción. Uso: bun run iris   (o: npm run iris)
// No necesita el gestor de paquetes para los pasos internos, así funciona
// igual con Bun o con npm, siempre que las dependencias estén instaladas.
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function run(args, label) {
  return new Promise((resolve, reject) => {
    console.log(`\n— ${label} —`);
    const child = spawn(process.execPath, args, { cwd: root, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} terminó con código ${code}.`));
    });
  });
}

if (!fs.existsSync(path.join(root, "node_modules"))) {
  console.error("Faltan las dependencias. Primero ejecuta: bun install   (o: npm install)");
  process.exit(1);
}
if (!fs.existsSync(path.join(root, ".env"))) {
  console.warn("Aviso: no existe .env. Iris arrancará, pero no podrá conversar hasta que pongas GEMINI_API_KEY (cp .env.example .env).");
}

try {
  await run([path.join(root, "node_modules", "vite", "bin", "vite.js"), "build"], "Compilando la interfaz de Iris");
  await run(
    [
      path.join(root, "node_modules", "esbuild", "bin", "esbuild"),
      "server.ts",
      "--bundle",
      "--platform=node",
      "--format=esm",
      "--target=node20",
      "--packages=external",
      "--external:vite",
      "--outfile=dist/server.mjs",
    ],
    "Compilando el servidor de Iris"
  );
} catch (err) {
  console.error(`\nNo se pudo compilar Iris: ${err.message}`);
  console.error("Revisa el error de arriba; la guía completa está en PRUEBA_IRIS.md");
  process.exit(1);
}

console.log("\n— Despertando a Iris —");
const server = spawn(process.execPath, [path.join(root, "dist", "server.mjs")], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, NODE_ENV: "production" },
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.kill(signal));
}
server.once("exit", (code) => process.exit(code ?? 0));
