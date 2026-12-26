import {
  BRANCH_DEFAULT_LIVEKIT_PROVIDER,
  BRANCH_IMPLEMENTED_PROVIDERS,
  CREDENTIAL_TEMPLATE_FILE,
  MANDATORY_TEST_QUESTIONS,
  UNIFORM_GREETING,
} from "@/lib/livekit/branch-config";
import type {
  LiveKitProviderId,
  LiveKitProviderSummary,
  LiveKitStatusResponse,
} from "@/lib/livekit/types";

type LiveKitProviderMeta = {
  id: LiveKitProviderId;
  order: "1/4" | "2/4" | "3/4" | "4/4";
  name: string;
  subtitle: string;
  branchName: string;
  docsUrl: string;
  providerEnvVars: string[];
  aliases?: Record<string, string[]>;
};

export const LIVEKIT_PROVIDER_CATALOG: readonly LiveKitProviderMeta[] = [
  {
    id: "spatialreal",
    order: "1/4",
    name: "SpatialReal",
    subtitle: "On-device 3D Gaussian avatar · LiveKit motion stream",
    branchName: "feat/livekit-1-spatialreal",
    docsUrl: "https://docs.spatialreal.ai/avatar-integration/livekit/overview",
    providerEnvVars: ["SPATIALREAL_API_KEY", "SPATIALREAL_APP_ID", "SPATIALREAL_AVATAR_ID"],
  },
  {
    id: "simli",
    order: "2/4",
    name: "Simli (LiveKit)",
    subtitle: "Photorealistic real-time video avatar · LiveKit plugin",
    branchName: "feat/livekit-2-simli",
    docsUrl: "https://docs.livekit.io/agents/models/avatar/plugins/simli",
    providerEnvVars: ["SIMLI_API_KEY", "SIMLI_FACE_ID"],
    aliases: { SIMLI_FACE_ID: ["FACE_ID_SIMLI"] },
  },
  {
    id: "meshlite",
    order: "3/4",
    name: "MeshLite",
    subtitle: "Lightweight real-time avatar · LiveKit plugin",
    branchName: "feat/livekit-3-meshlite",
    docsUrl: "https://github.com/meshlite-avatar",
    providerEnvVars: ["MESHLITE_API_KEY", "MESHLITE_AVATAR_ID"],
    aliases: {
      MESHLITE_API_KEY: ["MESHLITE_SECRET_KEY"],
      MESHLITE_AVATAR_ID: ["MESHLITE_AVATAR"],
    },
  },
  {
    id: "bithuman",
    order: "4/4",
    name: "LiveKit + bitHuman",
    subtitle: "Expressive 3D avatar · LiveKit plugin",
    branchName: "feat/livekit-4-bithuman",
    docsUrl: "https://docs.livekit.io/agents/models/avatar/plugins/bithuman",
    providerEnvVars: ["BITHUMAN_API_SECRET", "BITHUMAN_MODEL_PATH"],
    aliases: { BITHUMAN_API_SECRET: ["BITHUMAN_API_KEY"] },
  },
];

const VALID_PROVIDER_IDS = new Set<LiveKitProviderId>(
  LIVEKIT_PROVIDER_CATALOG.map((item) => item.id),
);

export function isEnvValueConfigured(name: string, raw?: string): boolean {
  const value = (raw ?? process.env[name])?.trim().replace(/^["']|["']$/g, "").trim();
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
  if (name === "LIVEKIT_URL") {
    return /^wss?:\/\/[a-zA-Z0-9.-]+/.test(value);
  }
  if (name.endsWith("_URL") || name.endsWith("_BASE_URL")) {
    return /^https?:\/\/[a-zA-Z0-9.-]+/.test(value) || /^wss?:\/\/[a-zA-Z0-9.-]+/.test(value);
  }
  return true;
}

export function getActiveLiveKitProvider(): {
  provider: LiveKitProviderId;
  overrideActive: boolean;
} {
  const envRaw = process.env.ACTIVE_LIVEKIT_PROVIDER?.trim().toLowerCase() as
    | LiveKitProviderId
    | undefined;
  if (envRaw && VALID_PROVIDER_IDS.has(envRaw)) {
    return { provider: envRaw, overrideActive: envRaw !== BRANCH_DEFAULT_LIVEKIT_PROVIDER };
  }
  return { provider: BRANCH_DEFAULT_LIVEKIT_PROVIDER, overrideActive: false };
}

export function getMissingLiveKitCoreEnvVars(): string[] {
  const required = ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"];
  return required.filter((name) => !isEnvValueConfigured(name));
}

export function inspectVoicePipelineEnv(): {
  stt: string | null;
  llm: string | null;
  tts: string | null;
  missingVoiceEnvVars: string[];
} {
  const hasOpenAI = isEnvValueConfigured("OPENAI_API_KEY");
  const hasDeepgram = isEnvValueConfigured("DEEPGRAM_API_KEY");
  const hasCartesia = isEnvValueConfigured("CARTESIA_API_KEY");
  const hasElevenLabs = isEnvValueConfigured("ELEVENLABS_API_KEY");
  const hasCustomLlm =
    isEnvValueConfigured("LLM_BASE_URL") &&
    isEnvValueConfigured("LLM_API_KEY") &&
    isEnvValueConfigured("LLM_MODEL");
  const hasLunaLlm =
    isEnvValueConfigured("LUNA_API_BASE_URL") &&
    isEnvValueConfigured("LUNA_API_KEY") &&
    isEnvValueConfigured("LUNA_MODEL");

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

  const missingVoiceEnvVars: string[] = [];
  if (!stt) missingVoiceEnvVars.push("DEEPGRAM_API_KEY (atau OPENAI_API_KEY)");
  if (!llm) missingVoiceEnvVars.push("LLM_BASE_URL + LLM_API_KEY + LLM_MODEL (atau OPENAI_API_KEY)");
  if (!tts) missingVoiceEnvVars.push("ELEVENLABS_API_KEY (atau CARTESIA_API_KEY / OPENAI_API_KEY)");

  return { stt, llm, tts, missingVoiceEnvVars };
}

export function getProviderSummary(providerId: LiveKitProviderId): LiveKitProviderSummary {
  const meta = LIVEKIT_PROVIDER_CATALOG.find((item) => item.id === providerId);
  if (!meta) {
    throw new Error(`Unknown LiveKit provider: ${providerId}`);
  }
  const { provider: activeProvider } = getActiveLiveKitProvider();
  const missingCoreEnvVars = getMissingLiveKitCoreEnvVars();
  const missingProviderEnvVars = meta.providerEnvVars.filter((name) => {
    const candidates = [name, ...(meta.aliases?.[name] ?? [])];
    return !candidates.some((candidate) => isEnvValueConfigured(candidate));
  });
  const voice = inspectVoicePipelineEnv();
  const missingEnvVars = [
    ...missingCoreEnvVars,
    ...missingProviderEnvVars,
    ...voice.missingVoiceEnvVars,
  ];
  const configured = missingEnvVars.length === 0;

  return {
    id: meta.id,
    order: meta.order,
    name: meta.name,
    subtitle: meta.subtitle,
    branchName: meta.branchName,
    docsUrl: meta.docsUrl,
    implementedOnBranch: BRANCH_IMPLEMENTED_PROVIDERS.has(meta.id),
    active: activeProvider === meta.id,
    status: configured ? "READY" : "PROVIDER_UNCONFIGURED",
    missingCoreEnvVars,
    missingProviderEnvVars,
    missingVoiceEnvVars: voice.missingVoiceEnvVars,
    missingEnvVars,
    voicePipelineSummary: {
      stt: voice.stt,
      llm: voice.llm,
      tts: voice.tts,
    },
  };
}

export function getLiveKitStatus(): LiveKitStatusResponse {
  const { provider: activeProvider, overrideActive } = getActiveLiveKitProvider();
  const providers = LIVEKIT_PROVIDER_CATALOG.map((item) => getProviderSummary(item.id));
  const activeSummary = providers.find((item) => item.id === activeProvider);

  return {
    branchDefaultProvider: BRANCH_DEFAULT_LIVEKIT_PROVIDER,
    activeProvider,
    overrideActive,
    activeStatus: activeSummary?.status ?? "PROVIDER_UNCONFIGURED",
    greeting: UNIFORM_GREETING,
    testQuestions: MANDATORY_TEST_QUESTIONS,
    credentialTemplateFile: CREDENTIAL_TEMPLATE_FILE,
    providers,
  };
}
