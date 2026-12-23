// Verified against the public Hedra v3 model schema on 2026-12-23.
// Job status SSE is not a live audio/video or duplex conversation protocol.
export const hedraCapabilities = {
  id: "hedra" as const,
  name: "Hedra — Kartun perempuan",
  assessment: "blocked_for_live_duplex" as const,
  model: "hedra-avatar",
  verifiedWorkflow: "async_image_audio_to_video",
  liveDuplexVerified: false,
  generationTested: false,
  generationAttempt: {
    date: "2026-12-23",
    status: "blocked_api_balance",
    httpStatus: 402,
    code: "INSUFFICIENT_BALANCE",
    estimatedCostUsd: 0.185715,
    resolution: "540p",
    audioDurationSeconds: 7.42,
    jobCreated: false,
  },
  sample: { image: "/benchmark/hedra/ayu-reference.jpg", audio: "/benchmark/hedra/ayu-voice.mp3" },
  requiredInputs: ["start_image", "audio", "prompt", "aspect_ratio", "resolution"],
  setup: {
    apiKeyConfigured: false,
    avatarImageConfigured: true,
    voiceAudioConfigured: true,
  },
  sources: [
    "https://www.hedra.com/docs/pages/developer/v3/authentication",
    "https://www.hedra.com/docs/pages/developer/v3/model-jobs",
    "https://api.hedra.com/v3/models/hedra-avatar",
    "https://api.hedra.com/v3/models/hedra-avatar/openapi.json",
  ],
};

export function getHedraAssessment() {
  return {
    ...hedraCapabilities,
    setup: { ...hedraCapabilities.setup, apiKeyConfigured: Boolean(process.env.HEDRA_API_KEY?.trim()) },
  };
}

export function createHedraSession(): Response {
  return Response.json({
    code: "PROVIDER_CAPABILITY_UNSUPPORTED",
    error: "Hedra yang terverifikasi memakai job video asinkron dari gambar dan audio. Sesi suara live duplex belum tersedia pada kontrak yang ditemukan.",
    assessment: getHedraAssessment(),
  }, { status: 501, headers: { "Cache-Control": "no-store" } });
}
