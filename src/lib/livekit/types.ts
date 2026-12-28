export type LiveKitProviderId = "spatialreal" | "simli" | "meshlite" | "bithuman";

export type LiveKitConfigState = "READY" | "PROVIDER_UNCONFIGURED";

export type LiveKitProviderSummary = {
  id: LiveKitProviderId;
  order: "1/4" | "2/4" | "3/4" | "4/4";
  name: string;
  subtitle: string;
  branchName: string;
  docsUrl: string;
  implementedOnBranch: boolean;
  active: boolean;
  status: LiveKitConfigState;
  missingCoreEnvVars: string[];
  missingProviderEnvVars: string[];
  missingVoiceEnvVars: string[];
  missingEnvVars: string[];
  voicePipelineSummary: {
    stt: string | null;
    llm: string | null;
    tts: string | null;
  };
};

export type LiveKitStatusResponse = {
  branchDefaultProvider: LiveKitProviderId;
  activeProvider: LiveKitProviderId;
  overrideActive: boolean;
  activeStatus: LiveKitConfigState;
  greeting: string;
  testQuestions: readonly string[];
  credentialTemplateFile: string;
  providers: LiveKitProviderSummary[];
};

export type SpatialRealSessionPayload = {
  provider: "spatialreal";
  session: {
    url: string;
    roomName: string;
    roomToken: string;
    sessionToken: string;
    appId: string;
    avatarId: string;
    environment?: string;
    participantIdentity: string;
    greeting: string;
  };
};

export type MeshLiteLiveKitSessionPayload = {
  provider: "meshlite";
  session: {
    url: string;
    roomName: string;
    roomToken: string;
    participantIdentity: string;
    agentName: string;
    greeting: string;
    avatarId: string;
    publishableKey: string;
    publicOrigin: string;
  };
};
