export type AvatarProviderId = "anam" | "bithuman" | "simli" | "protoface" | "beyondpresence";
export type AvatarBenchmarkState = "done" | "active" | "pending";

export type AvatarProviderSummary = {
  id: AvatarProviderId;
  name: string;
  description: string;
  state: AvatarBenchmarkState;
  enabled: boolean;
  ready: boolean;
};

export type AvatarProvidersResponse = {
  activeProvider: AvatarProviderId | null;
  progress: "4/4";
  providers: AvatarProviderSummary[];
};

export type AvatarSessionResponse = {
  provider: AvatarProviderId;
  session: Record<string, unknown>;
};
