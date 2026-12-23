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
    id: "protoface",
    name: "Protoface — Cartoon Female",
    description: "Kartun 3D perempuan · Kandidat 4/4",
    state: "active",
    envEnabled: "PROVIDER_PROTOFACE_ENABLED",
    credentials: ["PROTOFACE_EMBED_ID"],
  },
];

const providerIds = new Set<AvatarProviderId>(providerDefinitions.map((provider) => provider.id));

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

export function missingProviderCredentials(provider: AvatarProviderId): string[] {
  if (provider === "simli" && process.env.SIMLI_SESSION_MODE === "studio") {
    return ["SIMLI_API_KEY", "SIMLI_AGENT_ID"].filter((name) => !process.env[name]?.trim());
  }
  const definition = providerDefinitions.find((candidate) => candidate.id === provider);
  if (!definition) return [];
  return definition.credentials.filter((name) => {
    const aliases = definition.credentialAliases?.[name] ?? [];
    return ![name, ...aliases].some((candidate) => process.env[candidate]?.trim());
  });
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
