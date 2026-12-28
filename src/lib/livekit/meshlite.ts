import { AccessToken, RoomAgentDispatch, RoomConfiguration } from "livekit-server-sdk";
import { MESHLITE_AGENT_NAME, UNIFORM_GREETING } from "@/lib/livekit/branch-config";
import { getProviderSummary } from "@/lib/livekit/registry";
import type { MeshLiteLiveKitSessionPayload } from "@/lib/livekit/types";

export async function createMeshLiteLiveKitSession(): Promise<Response> {
  const summary = getProviderSummary("meshlite");
  const missingAll = [
    ...summary.missingCoreEnvVars,
    ...summary.missingProviderEnvVars,
    ...summary.missingVoiceEnvVars,
  ];

  if (missingAll.length > 0) {
    return Response.json(
      {
        code: "PROVIDER_UNCONFIGURED",
        provider: "meshlite",
        error:
          "Kredensial MeshLite / LiveKit / Voice Pipeline belum lengkap. Isi variabel yang kosong di template_kredensial_lokal_jangan_di_commit.md lalu jalankan ulang npm run dev.",
        missingCoreEnvVars: summary.missingCoreEnvVars,
        missingProviderEnvVars: summary.missingProviderEnvVars,
        missingVoiceEnvVars: summary.missingVoiceEnvVars,
        missingEnvVars: summary.missingEnvVars,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const livekitUrl = process.env.LIVEKIT_URL!.trim();
  const livekitApiKey = process.env.LIVEKIT_API_KEY!.trim();
  const livekitApiSecret = process.env.LIVEKIT_API_SECRET!.trim();

  try {
    const roomName = `easyrent-meshlite-${crypto.randomUUID().slice(0, 12)}`;
    const participantIdentity = `guest-${crypto.randomUUID().slice(0, 8)}`;

    const token = new AccessToken(livekitApiKey, livekitApiSecret, {
      identity: participantIdentity,
      name: "Easy Rent Guest",
      ttl: "1h",
    });
    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });
    // Explicit agent dispatch ensures this room always routes strictly to Branch 3/4 MeshLite worker
    token.roomConfig = new RoomConfiguration({
      agents: [new RoomAgentDispatch({ agentName: MESHLITE_AGENT_NAME })],
    });

    const roomToken = await token.toJwt();

    const body: MeshLiteLiveKitSessionPayload = {
      provider: "meshlite",
      session: {
        url: livekitUrl,
        roomName,
        roomToken,
        participantIdentity,
        agentName: MESHLITE_AGENT_NAME,
        greeting: UNIFORM_GREETING,
        avatarId: (process.env.MESHLITE_AVATAR_ID || process.env.MESHLITE_AVATAR)!.trim(),
        publishableKey: process.env.MESHLITE_PUBLISHABLE_KEY!.trim(),
        publicOrigin: process.env.MESHLITE_PUBLIC_ORIGIN!.trim(),
      },
    };

    return Response.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json(
      {
        code: "PROVIDER_UNREACHABLE",
        provider: "meshlite",
        error:
          "Gagal membuat LiveKit room token untuk MeshLite. Periksa konfigurasi LIVEKIT_URL, LIVEKIT_API_KEY, dan LIVEKIT_API_SECRET.",
      },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
