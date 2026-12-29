import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

// Locked branch candidate synced into ACTIVE_AVATAR_PROVIDER in-place (non-destructive, 0 duplicates).
const BRANCH_ACTIVE_PROVIDER = "bithuman";

const TEMPLATE_FILES = [
  path.join(ROOT_DIR, "template_kredensial_lokal_jangan_di_commit.md"),
  path.join(ROOT_DIR, "local_secrets_livekit_avatar.md"),
];
const ENV_LOCAL_PATH = path.join(ROOT_DIR, ".env.local");
const AGENT_ENV_PATH = path.join(ROOT_DIR, "agent", ".env");

// Strict allowlist of keys synced from local credential templates.
// Legacy keys in `.env.local` (ANAM_*, HEDRA_*, PROTOFACE_*, LUNA_*, PROVIDER_*_ENABLED,
// FACE_ID_SIMLI, SIMLI_AGENT_ID, SIMLI_SESSION_MODE, BITHUMAN_API_ENDPOINT, and all `#` comments)
// are ALWAYS preserved 100% intact.
const SYNCABLE_KEYS = [
  "ACTIVE_AVATAR_PROVIDER",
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
  "SPATIALREAL_ENVIRONMENT",
  "SIMLI_API_KEY",
  "SIMLI_FACE_ID",
  "MESHLITE_API_KEY",
  "MESHLITE_SECRET_KEY",
  "MESHLITE_PUBLISHABLE_KEY",
  "MESHLITE_PROJECT_ID",
  "MESHLITE_AVATAR_ID",
  "MESHLITE_AVATAR",
  "MESHLITE_BASE_URL",
  "MESHLITE_PUBLIC_ORIGIN",
  "BITHUMAN_API_SECRET",
  "BITHUMAN_API_KEY",
  "BITHUMAN_AGENT_CODE",
  "BITHUMAN_MODEL_PATH",
];

// Keys written to agent/.env (does NOT include ACTIVE_AVATAR_PROVIDER or ACTIVE_LIVEKIT_PROVIDER
// unless explicitly set, so each branch's locked default governs the active LiveKit candidate).
const AGENT_ENV_KEYS = [
  "ACTIVE_LIVEKIT_PROVIDER",
  "LIVEKIT_URL",
  "LIVEKIT_API_KEY",
  "LIVEKIT_API_SECRET",
  "LLM_BASE_URL",
  "LLM_API_KEY",
  "LLM_MODEL",
  "LUNA_API_BASE_URL",
  "LUNA_API_KEY",
  "LUNA_MODEL",
  "OPENAI_API_KEY",
  "OPENAI_LLM_MODEL",
  "DEEPGRAM_API_KEY",
  "CARTESIA_API_KEY",
  "ELEVENLABS_API_KEY",
  "ELEVENLABS_MODEL",
  "ELEVENLABS_VOICE_ID",
  "SPATIALREAL_API_KEY",
  "SPATIALREAL_APP_ID",
  "SPATIALREAL_AVATAR_ID",
  "SPATIALREAL_ENVIRONMENT",
  "SIMLI_API_KEY",
  "SIMLI_FACE_ID",
  "FACE_ID_SIMLI",
  "MESHLITE_API_KEY",
  "MESHLITE_SECRET_KEY",
  "MESHLITE_PUBLISHABLE_KEY",
  "MESHLITE_PROJECT_ID",
  "MESHLITE_AVATAR_ID",
  "MESHLITE_AVATAR",
  "MESHLITE_BASE_URL",
  "MESHLITE_PUBLIC_ORIGIN",
  "BITHUMAN_API_SECRET",
  "BITHUMAN_API_KEY",
  "BITHUMAN_AGENT_CODE",
  "BITHUMAN_MODEL_PATH",
];

const SYNCABLE_KEY_SET = new Set(SYNCABLE_KEYS);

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
  if (key.endsWith("_URL") || key.endsWith("_BASE_URL") || key.endsWith("_ORIGIN")) {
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

    const match = trimmed.match(/^([A-Za-z][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    const [, key, rawVal] = match;
    const val = rawVal.trim().replace(/^["']|["']$/g, "");
    result.set(key, val);
  }
  return result;
}

export function findDuplicateActiveKeys(text) {
  const counts = new Map();
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = trimmed.match(/^([A-Za-z][A-Za-z0-9_]*)\s*=/);
    if (!match) continue;
    const key = match[1];
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key);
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
      if (SYNCABLE_KEY_SET.has(key) && isMeaningfulValue(key, value)) {
        templateValues.set(key, value);
      }
    }
    break;
  }

  // Ensure ACTIVE_AVATAR_PROVIDER in .env.local tracks this branch's candidate in-place (0 duplicates)
  templateValues.set("ACTIVE_AVATAR_PROVIDER", BRANCH_ACTIVE_PROVIDER);

  const existingLocalText = existsSync(ENV_LOCAL_PATH)
    ? readFileSync(ENV_LOCAL_PATH, "utf8")
    : "";
  const existingLines = existingLocalText ? existingLocalText.split(/\r?\n/) : [];

  // Pass 1: Update existing uncommented keys IN-PLACE and eliminate any accidental duplicate
  // active lines for synced keys. NEVER alter or remove `#` comment lines or legacy keys.
  const seenSyncedKeys = new Set();
  const updatedInPlace = [];
  const nextLines = [];

  for (const line of existingLines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      nextLines.push(line);
      continue;
    }
    const match = trimmed.match(/^([A-Za-z][A-Za-z0-9_]*)\s*=/);
    if (!match) {
      nextLines.push(line);
      continue;
    }
    const key = match[1];
    if (templateValues.has(key)) {
      if (seenSyncedKeys.has(key)) {
        // Drop duplicate active occurrence to enforce 0 duplicate keys in .env.local
        continue;
      }
      seenSyncedKeys.add(key);
      updatedInPlace.push(key);
      nextLines.push(`${key}=${escapeEnvValue(templateValues.get(key))}`);
      continue;
    }
    nextLines.push(line);
  }

  // Pass 2: Append only genuinely brand-new keys under the LiveKit Final Evaluation section.
  const keysToAppend = [...templateValues.entries()].filter(([key]) => !seenSyncedKeys.has(key));
  const appendedKeys = keysToAppend.map(([key]) => key);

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

  const finalLocalText = `${nextLines.join("\n").replace(/\n*$/, "")}\n`;
  if (finalLocalText !== existingLocalText || !existsSync(ENV_LOCAL_PATH)) {
    writeFileSync(ENV_LOCAL_PATH, finalLocalText, { encoding: "utf8", mode: 0o600 });
  }

  const envLocalDuplicates = findDuplicateActiveKeys(finalLocalText);
  const effectiveLocalMap = parseEnvLines(finalLocalText, { onlyFenced: false });

  // Merge effective values (.env.local + template) for agent/.env (0 duplicates guaranteed)
  const merged = new Map();
  for (const [key, value] of effectiveLocalMap.entries()) {
    if (isMeaningfulValue(key, value)) merged.set(key, value);
  }
  for (const [key, value] of templateValues.entries()) {
    if (isMeaningfulValue(key, value)) merged.set(key, value);
  }
  if (!merged.has("SIMLI_FACE_ID") && merged.has("FACE_ID_SIMLI")) {
    merged.set("SIMLI_FACE_ID", merged.get("FACE_ID_SIMLI"));
  }

  const agentLines = [
    "# Auto-synced for Easy Rent Bali LiveKit Agent Worker (DO NOT COMMIT)",
    "# Source: template_kredensial_lokal_jangan_di_commit.md + .env.local",
    "# Note: Leave ACTIVE_LIVEKIT_PROVIDER unset so each branch locks its own default candidate.",
    "",
  ];
  const writtenAgentKeys = new Set();
  for (const key of AGENT_ENV_KEYS) {
    if (writtenAgentKeys.has(key)) continue;
    const val = merged.get(key);
    if (val && isMeaningfulValue(key, val)) {
      writtenAgentKeys.add(key);
      agentLines.push(`${key}=${escapeEnvValue(val)}`);
    }
  }
  const finalAgentText = `${agentLines.join("\n")}\n`;
  mkdirSync(path.dirname(AGENT_ENV_PATH), { recursive: true });
  writeFileSync(AGENT_ENV_PATH, finalAgentText, { encoding: "utf8", mode: 0o600 });

  const agentEnvDuplicates = findDuplicateActiveKeys(finalAgentText);

  const report = {
    templateFound,
    updatedInPlace,
    appendedKeys,
    configuredKeys: SYNCABLE_KEYS.filter((key) => merged.has(key)),
    missingKeys: SYNCABLE_KEYS.filter((key) => !merged.has(key)),
    envLocalDuplicates,
    agentEnvDuplicates,
    hasLunaFallback:
      merged.has("LUNA_API_BASE_URL") &&
      merged.has("LUNA_API_KEY") &&
      merged.has("LUNA_MODEL"),
  };

  if (!quiet) {
    console.log(`[sync-env] Template          : ${report.templateFound ?? "not found"}`);
    console.log(`[sync-env] Updated in-place  : ${report.updatedInPlace.join(", ") || "(none)"}`);
    console.log(`[sync-env] Appended new keys : ${report.appendedKeys.join(", ") || "(none)"}`);
    console.log(`[sync-env] Configured (${report.configuredKeys.length})   : ${report.configuredKeys.join(", ") || "(none)"}`);
    console.log(`[sync-env] Missing (${report.missingKeys.length})      : ${report.missingKeys.join(", ") || "(none)"}`);
    console.log(`[sync-env] Duplicate check   : .env.local=${report.envLocalDuplicates.length}, agent/.env=${report.agentEnvDuplicates.length}`);
  }

  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  syncLocalEnv({ quiet: false });
}
