import { AccessToken } from "livekit-server-sdk";
import { UNIFORM_GREETING } from "@/lib/livekit/branch-config";
import { getProviderSummary, isEnvValueConfigured } from "@/lib/livekit/registry";
import type { SpatialRealSessionPayload } from "@/lib/livekit/types";

const DEFAULT_SPATIALREAL_CONSOLE_API = "https://api.spatialreal.com";
const SESSION_TOKEN_TTL_SECONDS = 3600;
const REQUEST_TIMEOUT_MS = 15_000;

async function mintSpatialRealSessionToken(apiKey: string): Promise<string> {
  const baseUrl = (
    process.env.SPATIALREAL_CONSOLE_ENDPOINT?.trim() || DEFAULT_SPATIALREAL_CONSOLE_API
  ).replace(/\/+$/, "");

  const response = await fetch(`${baseUrl}/v1/auth/session-token`, {
    method: "POST",
    headers: {
      "X-API-KEY": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      expire_at: Math.floor(Date.now() / 1000) + SESSION_TOKEN_TTL_SECONDS,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`SPATIALREAL_UPSTREAM_${response.status}`);
  }

  const payload: unknown = await response.json().catch(() => null);
  const sessionToken =
    payload &&
    typeof payload === "object" &&
    "session_token" in payload &&
    typeof payload.session_token === "string"
      ? payload.session_token.trim()
      : "";

  if (!sessionToken) {
    throw new Error("SPATIALREAL_INVALID_TOKEN_RESPONSE");
  }

  return sessionToken;
}

export async function createSpatialRealLiveKitSession(): Promise<Response> {
  const summary = getProviderSummary("spatialreal");
  const missingServerSide = [
    ...summary.missingCoreEnvVars,
    ...summary.missingProviderEnvVars,
  ];

  if (missingServerSide.length > 0 || summary.missingVoiceEnvVars.length > 0) {
    return Response.json(
      {
        code: "PROVIDER_UNCONFIGURED",
        provider: "spatialreal",
        error:
          "Kredensial SpatialReal / LiveKit / Voice Pipeline belum lengkap. Isi variabel yang kosong di template_kredensial_lokal_jangan_di_commit.md lalu jalankan ulang npm run dev.",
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
  const spatialRealApiKey = process.env.SPATIALREAL_API_KEY!.trim();
  const appId = process.env.SPATIALREAL_APP_ID!.trim();
  const avatarId = process.env.SPATIALREAL_AVATAR_ID!.trim();
  const environment = isEnvValueConfigured("SPATIALREAL_ENVIRONMENT")
    ? process.env.SPATIALREAL_ENVIRONMENT!.trim()
    : undefined;

  try {
    const roomName = `easyrent-spatialreal-${crypto.randomUUID().slice(0, 12)}`;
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

    const [roomToken, sessionToken] = await Promise.all([
      token.toJwt(),
      mintSpatialRealSessionToken(spatialRealApiKey),
    ]);

    const body: SpatialRealSessionPayload = {
      provider: "spatialreal",
      session: {
        url: livekitUrl,
        roomName,
        roomToken,
        sessionToken,
        appId,
        avatarId,
        ...(environment ? { environment } : {}),
        participantIdentity,
        greeting: UNIFORM_GREETING,
      },
    };

    return Response.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (reason: unknown) {
    const code = reason instanceof Error ? reason.message : "SPATIALREAL_TOKEN_ERROR";
    const upstreamMatch = code.match(/^SPATIALREAL_UPSTREAM_(\d+)$/);
    if (upstreamMatch) {
      return Response.json(
        {
          code: "PROVIDER_UPSTREAM_ERROR",
          provider: "spatialreal",
          error: `SpatialReal menolak permintaan session token (HTTP ${upstreamMatch[1]}). Periksa SPATIALREAL_API_KEY dan SPATIALREAL_APP_ID.`,
        },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }
    return Response.json(
      {
        code: "PROVIDER_UNREACHABLE",
        provider: "spatialreal",
        error:
          "Gagal membuat LiveKit room token atau SpatialReal session token. Periksa koneksi internet dan konfigurasi kredensial lokal.",
      },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
