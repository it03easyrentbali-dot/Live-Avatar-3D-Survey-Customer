import type { AvatarProviderId, AvatarProviderSummary } from "@/lib/providers/types";

type ProviderDefinition = Omit<AvatarProviderSummary, "enabled" | "ready"> & {
  envEnabled: string;
  credentials: string[];
  credentialAliases?: Record<string, string[]>;
};

export const providerDefinitions: ProviderDefinition[] = [
  {
    id: "anam",
    name: "Anam AI",
    description: "Realistis perempuan · Kandidat 1/4",
    state: "done",
    envEnabled: "PROVIDER_ANAM_ENABLED",
    credentials: ["ANAM_API_KEY", "ANAM_PERSONA_ID"],
  },
  {
    id: "bithuman",
    name: "bitHuman — Kadek",
    description: "Kartun 3D cowok · Expression 2 · Kandidat 2/4",
    state: "done",
    envEnabled: "PROVIDER_BITHUMAN_ENABLED",
    credentials: ["BITHUMAN_API_KEY", "BITHUMAN_AGENT_CODE"],
  },
  {
    id: "simli",
    name: "Simli — Realistic Male",
    description: "Realistis cowok · Kandidat 3/4",
    state: "done",
    envEnabled: "PROVIDER_SIMLI_ENABLED",
    credentials: ["SIMLI_API_KEY", "SIMLI_FACE_ID"],
    credentialAliases: { SIMLI_FACE_ID: ["FACE_ID_SIMLI"] },
  },
  {
    id: "beyondpresence",
    name: "Beyond Presence",
    description: "Managed live agent · Kandidat 4/4",
    state: "active",
    envEnabled: "PROVIDER_BEYONDPRESENCE_ENABLED",
    credentials: ["BEYOND_PRESENCE_API_KEY", "BEYOND_PRESENCE_AGENT_ID"],
    credentialAliases: { BEYOND_PRESENCE_API_KEY: ["API_KEY_BEYOND_PRESENCE"] },
  },
];

const providerIds = new Set<AvatarProviderId>(["anam", "bithuman", "simli", "beyondpresence"]);

export function getActiveAvatarProvider(): AvatarProviderId | null {
  const provider = process.env.ACTIVE_AVATAR_PROVIDER?.trim().toLowerCase() as AvatarProviderId | undefined;
  return provider && providerIds.has(provider) ? provider : null;
}

export function isProviderEnabled(provider: AvatarProviderId): boolean {
  const definition = providerDefinitions.find((candidate) => candidate.id === provider);
  return Boolean(definition && process.env[definition.envEnabled]?.trim().toLowerCase() === "true");
}

export function providerCredentialsReady(provider: AvatarProviderId): boolean {
  if (provider === "simli" && process.env.SIMLI_SESSION_MODE === "studio") {
    return Boolean(process.env.SIMLI_API_KEY?.trim() && process.env.SIMLI_AGENT_ID?.trim());
  }
  const definition = providerDefinitions.find((candidate) => candidate.id === provider);
  return Boolean(definition && definition.credentials.every((name) => {
    const names = [name, ...(definition.credentialAliases?.[name] ?? [])];
    return names.some((candidate) => process.env[candidate]?.trim());
  }));
}

export function canRunProvider(provider: AvatarProviderId): boolean {
  return getActiveAvatarProvider() === provider && isProviderEnabled(provider) && providerCredentialsReady(provider);
}

export function getProviderSummaries() {
  const activeProvider = getActiveAvatarProvider();
  return {
    activeProvider,
    progress: "4/4" as const,
    providers: providerDefinitions.map((provider) => ({
      id: provider.id,
      name: provider.name,
      description: provider.description,
      state: provider.state,
      enabled: isProviderEnabled(provider.id),
      ready: providerCredentialsReady(provider.id),
    })),
  };
}
