import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const TEMPLATE_FILES = [
  path.join(ROOT_DIR, "template_kredensial_lokal_jangan_di_commit.md"),
  path.join(ROOT_DIR, "local_secrets_livekit_avatar.md"),
];
const ENV_LOCAL_PATH = path.join(ROOT_DIR, ".env.local");
const AGENT_ENV_PATH = path.join(ROOT_DIR, "agent", ".env");

// Keys that are allowed to be synced from local credential templates.
const SYNCABLE_KEYS = [
  "LIVEKIT_URL",
  "LIVEKIT_API_KEY",
  "LIVEKIT_API_SECRET",
  "LLM_BASE_URL",
  "LLM_API_KEY",
  "LLM_MODEL",
  "OPENAI_API_KEY",
  "OPENAI_LLM_MODEL",
  "DEEPGRAM_API_KEY",
  "CARTESIA_API_KEY",
  "ELEVENLABS_API_KEY",
  "SPATIALREAL_API_KEY",
  "SPATIALREAL_APP_ID",
  "SPATIALREAL_AVATAR_ID",
  "SIMLI_API_KEY",
  "SIMLI_FACE_ID",
  "MESHLITE_API_KEY",
  "MESHLITE_AVATAR_ID",
  "MESHLITE_BASE_URL",
  "BITHUMAN_API_SECRET",
  "BITHUMAN_API_KEY",
  "BITHUMAN_AGENT_CODE",
  "BITHUMAN_MODEL_PATH",
];

// Additional keys already in .env.local that the agent can inherit as fallbacks.
const AGENT_INHERIT_KEYS = [
  ...SYNCABLE_KEYS,
  "ACTIVE_LIVEKIT_PROVIDER",
  "FACE_ID_SIMLI",
  "LUNA_API_BASE_URL",
  "LUNA_API_KEY",
  "LUNA_MODEL",
];

export function isMeaningfulValue(key, rawValue) {
  if (typeof rawValue !== "string") return false;
  const value = rawValue.trim().replace(/^["']|["']$/g, "").trim();
  if (!value) return false;
  const upper = value.toUpperCase();
  if (
    value.startsWith("<") ||
    upper.includes("ISI_") ||
    upper.includes("YOUR_") ||
    upper.includes("PASTE_") ||
    value === "..." ||
    value === "xxx" ||
    value === "changeme"
  ) {
    return false;
  }
  if (key === "LIVEKIT_URL") {
    return /^wss?:\/\/[a-zA-Z0-9.-]+/.test(value);
  }
  if (key.endsWith("_URL") || key.endsWith("_BASE_URL")) {
    return /^https?:\/\/[a-zA-Z0-9.-]+/.test(value) || /^wss?:\/\/[a-zA-Z0-9.-]+/.test(value);
  }
  return true;
}

export function parseEnvLines(text, { onlyFenced = false } = {}) {
  const result = new Map();
  const lines = text.split(/\r?\n/);
  let inFence = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inFence = !inFence;
      continue;
    }
    if (onlyFenced && !inFence) continue;
    if (!trimmed || trimmed.startsWith("#")) continue;

    const match = trimmed.match(/^([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    const [, key, rawVal] = match;
    const val = rawVal.trim().replace(/^["']|["']$/g, "");
    result.set(key, val);
  }
  return result;
}

function escapeEnvValue(value) {
  if (/[\s#"'`$\\]/.test(value)) {
    return JSON.stringify(value);
  }
  return value;
}

export function syncLocalEnv({ quiet = false } = {}) {
  const templateValues = new Map();
  let templateFound = null;

  for (const filePath of TEMPLATE_FILES) {
    if (!existsSync(filePath)) continue;
    templateFound = path.basename(filePath);
    const parsed = parseEnvLines(readFileSync(filePath, "utf8"), { onlyFenced: true });
    for (const [key, value] of parsed.entries()) {
      if (SYNCABLE_KEYS.includes(key) && isMeaningfulValue(key, value)) {
        templateValues.set(key, value);
      }
    }
    break;
  }

  const existingLocalText = existsSync(ENV_LOCAL_PATH)
    ? readFileSync(ENV_LOCAL_PATH, "utf8")
    : "";
  const existingLines = existingLocalText ? existingLocalText.split(/\r?\n/) : [];
  const existingLocalMap = parseEnvLines(existingLocalText, { onlyFenced: false });

  // Update existing uncommented keys in-place; NEVER remove or alter '#' commented lines.
  const updatedKeys = new Set();
  const nextLines = existingLines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return line;
    const match = trimmed.match(/^([A-Z][A-Z0-9_]*)\s*=/);
    if (!match) return line;
    const key = match[1];
    if (templateValues.has(key)) {
      updatedKeys.add(key);
      return `${key}=${escapeEnvValue(templateValues.get(key))}`;
    }
    return line;
  });

  const keysToAppend = [...templateValues.entries()].filter(([key]) => !updatedKeys.has(key));
  if (keysToAppend.length > 0) {
    const marker = "# === LiveKit Final Evaluation (Synced from local credential template) ===";
    if (!nextLines.some((line) => line.trim() === marker)) {
      if (nextLines.length > 0 && nextLines[nextLines.length - 1].trim() !== "") {
        nextLines.push("");
      }
      nextLines.push(marker);
    }
    for (const [key, value] of keysToAppend) {
      nextLines.push(`${key}=${escapeEnvValue(value)}`);
    }
  }

  if (keysToAppend.length > 0 || updatedKeys.size > 0 || !existsSync(ENV_LOCAL_PATH)) {
    const output = `${nextLines.join("\n").replace(/\n*$/, "")}\n`;
    writeFileSync(ENV_LOCAL_PATH, output, { encoding: "utf8", mode: 0o600 });
  }

  // Merge effective values (.env.local + template) for agent/.env
  const merged = new Map();
  for (const [key, value] of existingLocalMap.entries()) {
    if (isMeaningfulValue(key, value)) merged.set(key, value);
  }
  for (const [key, value] of templateValues.entries()) {
    if (isMeaningfulValue(key, value)) merged.set(key, value);
  }
  // Map legacy alias FACE_ID_SIMLI -> SIMLI_FACE_ID if needed
  if (!merged.has("SIMLI_FACE_ID") && merged.has("FACE_ID_SIMLI")) {
    merged.set("SIMLI_FACE_ID", merged.get("FACE_ID_SIMLI"));
  }

  const agentLines = [
    "# Auto-synced for Easy Rent Bali LiveKit Agent Worker (DO NOT COMMIT)",
    "# Source: template_kredensial_lokal_jangan_di_commit.md + .env.local",
    "# Note: Leave ACTIVE_LIVEKIT_PROVIDER unset to use each branch's locked default provider.",
    "",
  ];
  for (const key of AGENT_INHERIT_KEYS) {
    const val = merged.get(key);
    if (val && isMeaningfulValue(key, val)) {
      agentLines.push(`${key}=${escapeEnvValue(val)}`);
    }
  }
  mkdirSync(path.dirname(AGENT_ENV_PATH), { recursive: true });
  writeFileSync(AGENT_ENV_PATH, `${agentLines.join("\n")}\n`, { encoding: "utf8", mode: 0o600 });

  const report = {
    templateFound,
    syncedFromTemplate: [...templateValues.keys()],
    configuredKeys: SYNCABLE_KEYS.filter((key) => merged.has(key)),
    missingKeys: SYNCABLE_KEYS.filter((key) => !merged.has(key)),
    hasLunaFallback:
      merged.has("LUNA_API_BASE_URL") &&
      merged.has("LUNA_API_KEY") &&
      merged.has("LUNA_MODEL"),
  };

  if (!quiet) {
    console.log(`[sync-env] Template: ${report.templateFound ?? "not found"}`);
    console.log(`[sync-env] Configured keys (${report.configuredKeys.length}): ${report.configuredKeys.join(", ") || "(none)"}`);
    console.log(`[sync-env] Missing keys (${report.missingKeys.length}): ${report.missingKeys.join(", ") || "(none)"}`);
    if (report.hasLunaFallback) {
      console.log("[sync-env] Fallback LLM detected in .env.local: LUNA_API_BASE_URL, LUNA_API_KEY, LUNA_MODEL");
    }
  }

  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  syncLocalEnv({ quiet: false });
}
