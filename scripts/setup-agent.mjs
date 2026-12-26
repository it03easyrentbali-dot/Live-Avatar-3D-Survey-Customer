import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const AGENT_DIR = path.resolve(__dirname, "..", "agent");

function run(cmd, args, cwd = AGENT_DIR) {
  const result = spawnSync(cmd, args, { cwd, stdio: "inherit" });
  return result.status === 0;
}

const hasUv = spawnSync("uv", ["--version"], { stdio: "ignore" }).status === 0;
if (!hasUv) {
  console.error("[agent:setup] `uv` tidak ditemukan di PATH. Install uv dulu: https://docs.astral.sh/uv/");
  process.exit(1);
}

console.log("[agent:setup] Membuat Python 3.12 virtualenv di agent/.venv ...");
if (!run("uv", ["venv", "--python", "3.12", ".venv"])) {
  process.exit(1);
}

const venvPython =
  process.platform === "win32"
    ? path.join(AGENT_DIR, ".venv", "Scripts", "python.exe")
    : path.join(AGENT_DIR, ".venv", "bin", "python");

console.log("[agent:setup] Memasang dependencies LiveKit Agents + SpatialReal plugin ...");
if (!run("uv", ["pip", "install", "--python", venvPython, "-r", "pyproject.toml"])) {
  process.exit(1);
}

console.log("[agent:setup] Selesai! Jalankan `npm run dev` dari root project.");
