import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isMeaningfulValue, parseEnvLines, syncLocalEnv } from "./sync-local-env.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const BRANCH_NAME = "feat/livekit-2-simli";
const BRANCH_DEFAULT_PROVIDER = "simli";
const CANDIDATE_LABEL = "2/4 — Simli (LiveKit Real-Time Video Avatar)";
const HOST = process.env.HOST?.trim() || "127.0.0.1";
const PORT = process.env.PORT?.trim() || "3000";
const AGENT_ONLY = process.argv.includes("--agent-only");

const PROVIDER_ENV_REQUIREMENTS = {
  spatialreal: ["SPATIALREAL_API_KEY", "SPATIALREAL_APP_ID", "SPATIALREAL_AVATAR_ID"],
  simli: ["SIMLI_API_KEY", "SIMLI_FACE_ID"],
  meshlite: ["MESHLITE_API_KEY", "MESHLITE_AVATAR_ID"],
  bithuman: ["BITHUMAN_API_SECRET", "BITHUMAN_MODEL_PATH"],
};

function loadEffectiveEnv() {
  const merged = new Map();
  for (const filePath of [path.join(ROOT_DIR, ".env.local"), path.join(ROOT_DIR, "agent", ".env")]) {
    if (!existsSync(filePath)) continue;
    const parsed = parseEnvLines(readFileSync(filePath, "utf8"), { onlyFenced: false });
    for (const [k, v] of parsed.entries()) {
      if (isMeaningfulValue(k, v)) merged.set(k, v);
    }
  }
  for (const [k, v] of Object.entries(process.env)) {
    if (typeof v === "string" && isMeaningfulValue(k, v)) {
      merged.set(k, v);
    }
  }
  return merged;
}

function inspectStatus(envMap) {
  const override = envMap.get("ACTIVE_LIVEKIT_PROVIDER")?.trim().toLowerCase();
  const activeProvider =
    override && Object.prototype.hasOwnProperty.call(PROVIDER_ENV_REQUIREMENTS, override)
      ? override
      : BRANCH_DEFAULT_PROVIDER;

  const missingCore = ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"].filter(
    (k) => !envMap.has(k),
  );
  const missingProvider = (PROVIDER_ENV_REQUIREMENTS[activeProvider] ?? []).filter((k) => {
    if (k === "SIMLI_FACE_ID") {
      return !envMap.has("SIMLI_FACE_ID") && !envMap.has("FACE_ID_SIMLI");
    }
    return !envMap.has(k);
  });

  const hasOpenAI = envMap.has("OPENAI_API_KEY");
  const hasDeepgram = envMap.has("DEEPGRAM_API_KEY");
  const hasCartesia = envMap.has("CARTESIA_API_KEY");
  const hasElevenLabs = envMap.has("ELEVENLABS_API_KEY");
  const hasCustomLlm =
    envMap.has("LLM_BASE_URL") && envMap.has("LLM_API_KEY") && envMap.has("LLM_MODEL");
  const hasLunaLlm =
    envMap.has("LUNA_API_BASE_URL") && envMap.has("LUNA_API_KEY") && envMap.has("LUNA_MODEL");

  const stt = hasDeepgram ? "Deepgram Nova-3 (multi)" : hasOpenAI ? "OpenAI Transcribe" : null;
  const llm = hasCustomLlm
    ? "Shared LLM (sub2api)"
    : hasOpenAI
      ? "OpenAI"
      : hasLunaLlm
        ? "Luna Fallback"
        : null;
  const tts = hasElevenLabs
    ? "ElevenLabs Flash v2.5"
    : hasCartesia
      ? "Cartesia Sonic-3"
      : hasOpenAI
        ? "OpenAI TTS"
        : null;

  const missingVoice = [];
  if (!stt) missingVoice.push("DEEPGRAM_API_KEY (atau OPENAI_API_KEY)");
  if (!llm) missingVoice.push("LLM_BASE_URL + LLM_API_KEY + LLM_MODEL (atau OPENAI_API_KEY)");
  if (!tts) missingVoice.push("ELEVENLABS_API_KEY (atau CARTESIA_API_KEY / OPENAI_API_KEY)");

  const ready = missingCore.length === 0 && missingProvider.length === 0 && missingVoice.length === 0;
  return {
    activeProvider,
    overrideActive: activeProvider !== BRANCH_DEFAULT_PROVIDER,
    ready,
    stt,
    llm,
    tts,
    missingCore,
    missingProvider,
    missingVoice,
  };
}

function prefixStream(stream, label, colorCode) {
  if (!stream) return;
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString("utf8");
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.trim().length === 0) continue;
      process.stdout.write(`\x1b[${colorCode}m[${label}]\x1b[0m ${line}\n`);
    }
  });
  stream.on("end", () => {
    if (buffer.trim().length > 0) {
      process.stdout.write(`\x1b[${colorCode}m[${label}]\x1b[0m ${buffer}\n`);
    }
  });
}

function resolveAgentCommand() {
  const unixPython = path.join(ROOT_DIR, "agent", ".venv", "bin", "python");
  const winPython = path.join(ROOT_DIR, "agent", ".venv", "Scripts", "python.exe");
  if (existsSync(unixPython)) {
    return { cmd: unixPython, args: [path.join(ROOT_DIR, "agent", "agent.py"), "dev"] };
  }
  if (existsSync(winPython)) {
    return { cmd: winPython, args: [path.join(ROOT_DIR, "agent", "agent.py"), "dev"] };
  }
  return null;
}

function resolveNextBin() {
  const binName = process.platform === "win32" ? "next.cmd" : "next";
  const localBin = path.join(ROOT_DIR, "node_modules", ".bin", binName);
  return existsSync(localBin) ? localBin : "npx";
}

// 1. Auto-sync filled credentials silently from local template -> .env.local + agent/.env
syncLocalEnv({ quiet: true });

// 2. Print clear startup status banner (never prints secret values)
const envMap = loadEffectiveEnv();
const status = inspectStatus(envMap);

console.log("");
console.log("========================================================================");
console.log("  Easy Rent Bali — Evaluasi Final Live Avatar (LiveKit)");
console.log(`  Branch            : ${BRANCH_NAME}`);
console.log(`  Kandidat Aktif    : ${CANDIDATE_LABEL}`);
console.log(
  `  Provider Resolved : ${status.activeProvider}${status.overrideActive ? " (override via ACTIVE_LIVEKIT_PROVIDER)" : " (branch default terkunci)"}`,
);
console.log(`  Status Konfig     : ${status.ready ? "READY (siap uji suara + video record)" : "PROVIDER_UNCONFIGURED"}`);
console.log(`  Voice Pipeline    : STT=${status.stt ?? "-"} | LLM=${status.llm ?? "-"} | TTS=${status.tts ?? "-"}`);
if (!AGENT_ONLY) {
  console.log(`  URL Localhost     : http://${HOST}:${PORT}  (atau http://localhost:${PORT})`);
}
console.log("  Video Record Dir  : artifacts/recordings/ (gitignored)");
if (!status.ready) {
  console.log("  ----------------------------------------------------------------------");
  console.log("  Variabel yang masih kosong (isi di template_kredensial_lokal_jangan_di_commit.md):");
  if (status.missingCore.length) console.log(`    - LiveKit Core   : ${status.missingCore.join(", ")}`);
  if (status.missingProvider.length) console.log(`    - Provider       : ${status.missingProvider.join(", ")}`);
  if (status.missingVoice.length) console.log(`    - Voice Pipeline : ${status.missingVoice.join(", ")}`);
}
console.log("========================================================================");
console.log("");

const children = [];
let shuttingDown = false;

function shutdown(signal = "SIGINT", exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      child.kill(signal);
    }
  }
  setTimeout(() => process.exit(exitCode), 300).unref();
}

process.on("SIGINT", () => shutdown("SIGINT", 0));
process.on("SIGTERM", () => shutdown("SIGTERM", 0));

if (!AGENT_ONLY) {
  const nextBin = resolveNextBin();
  const nextArgs =
    nextBin === "npx"
      ? ["next", "dev", "--webpack", "--hostname", HOST, "--port", PORT]
      : ["dev", "--webpack", "--hostname", HOST, "--port", PORT];

  const webProc = spawn(nextBin, nextArgs, {
    cwd: ROOT_DIR,
    env: { ...process.env, HOST, PORT },
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(webProc);
  prefixStream(webProc.stdout, "web", "36");
  prefixStream(webProc.stderr, "web", "33");
  webProc.on("exit", (code) => {
    if (!shuttingDown) {
      console.error(`[web] Next.js process exited with code ${code ?? 0}`);
      shutdown("SIGTERM", code ?? 1);
    }
  });
}

const agentCmd = resolveAgentCommand();
if (!status.ready) {
  console.log(
    "\x1b[33m[agent]\x1b[0m PROVIDER_UNCONFIGURED — LiveKit Agent worker standby hingga kredensial dilengkapi, lalu jalankan ulang `npm run dev`.",
  );
  if (AGENT_ONLY) {
    process.exit(2);
  }
} else if (!agentCmd) {
  console.log(
    "\x1b[33m[agent]\x1b[0m Python venv `agent/.venv` belum terpasang. Jalankan `npm run agent:setup` terlebih dahulu, lalu jalankan ulang `npm run dev`.",
  );
  if (AGENT_ONLY) {
    process.exit(1);
  }
} else {
  const agentProc = spawn(agentCmd.cmd, agentCmd.args, {
    cwd: path.join(ROOT_DIR, "agent"),
    env: { ...process.env, PYTHONUNBUFFERED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  children.push(agentProc);
  prefixStream(agentProc.stdout, "agent", "32");
  prefixStream(agentProc.stderr, "agent", "35");
  agentProc.on("exit", (code) => {
    if (!shuttingDown) {
      console.error(`[agent] LiveKit worker exited with code ${code ?? 0}`);
      if (AGENT_ONLY) {
        process.exit(code ?? 1);
      }
    }
  });
}
