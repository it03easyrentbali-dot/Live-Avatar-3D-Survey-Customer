const BEYOND_PRESENCE_API = "https://api.bey.dev/v1";
const REQUEST_TIMEOUT_MS = 20_000;

function getApiKey() {
  return process.env.BEYOND_PRESENCE_API_KEY?.trim() || process.env.API_KEY_BEYOND_PRESENCE?.trim() || "";
}

export async function listBeyondPresenceAgents(): Promise<Response> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return Response.json({ code: "PROVIDER_CONFIG_MISSING", error: "Isi API_KEY_BEYOND_PRESENCE di .env.local untuk memeriksa daftar agent." }, { status: 400 });
  }

  try {
    const response = await fetch(`${BEYOND_PRESENCE_API}/agents?limit=50`, {
      headers: { "x-api-key": apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      return Response.json({ code: response.status === 401 ? "PROVIDER_AUTH_FAILED" : "PROVIDER_UPSTREAM_ERROR", error: response.status === 401 ? "Beyond Presence menolak API key. Periksa key di .env.local." : `Daftar agent belum tersedia dari Beyond Presence (HTTP ${response.status}).` }, { status: response.status === 401 ? 401 : 502 });
    }

    const payload: unknown = await response.json().catch(() => null);
    const entries = payload && typeof payload === "object" && "data" in payload && Array.isArray(payload.data) ? payload.data : [];
    const agents = entries.flatMap((entry) => {
      if (!entry || typeof entry !== "object" || !("id" in entry) || typeof entry.id !== "string" || !("name" in entry) || typeof entry.name !== "string") return [];
      return [{
        id: entry.id,
        name: entry.name,
        avatarId: "avatar_id" in entry && typeof entry.avatar_id === "string" ? entry.avatar_id : null,
        language: "language" in entry && typeof entry.language === "string" ? entry.language : null,
      }];
    });
    return Response.json({ agents }, { headers: { "Cache-Control": "no-store" } });
  } catch (reason) {
    const timeout = reason instanceof Error && reason.name === "TimeoutError";
    return Response.json({ code: timeout ? "PROVIDER_TIMEOUT" : "PROVIDER_UNREACHABLE", error: timeout ? "Pemeriksaan Beyond Presence melewati batas waktu. Coba lagi." : "Tidak dapat menghubungi Beyond Presence." }, { status: timeout ? 504 : 502 });
  }
}

export async function createBeyondPresenceSession(): Promise<Response> {
  const apiKey = getApiKey();
  const agentId = process.env.BEYOND_PRESENCE_AGENT_ID?.trim();
  if (!apiKey || !agentId) {
    const missing = [!apiKey ? "API_KEY_BEYOND_PRESENCE" : null, !agentId ? "BEYOND_PRESENCE_AGENT_ID" : null].filter(Boolean).join(" dan ");
    return Response.json({ code: "PROVIDER_CONFIG_MISSING", error: `Konfigurasi Beyond Presence belum lengkap. Isi ${missing} di .env.local lalu mulai ulang server.` }, { status: 400 });
  }

  try {
    const response = await fetch(`${BEYOND_PRESENCE_API}/livekit-rooms`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": apiKey },
      body: JSON.stringify({ agent_id: agentId, tags: { source: "easyrent-local-avatar-benchmark" } }),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      return Response.json({ code: response.status === 401 ? "PROVIDER_AUTH_FAILED" : "PROVIDER_UPSTREAM_ERROR", error: response.status === 401 ? "Beyond Presence menolak API key. Periksa key di .env.local." : `Beyond Presence belum dapat membuat sesi (HTTP ${response.status}).`, upstreamStatus: response.status }, { status: 502 });
    }

    const payload: unknown = await response.json().catch(() => null);
    if (!payload || typeof payload !== "object" || !("id" in payload) || typeof payload.id !== "string" || !("livekit_url" in payload) || typeof payload.livekit_url !== "string" || !("livekit_token" in payload) || typeof payload.livekit_token !== "string") {
      return Response.json({ code: "PROVIDER_INVALID_RESPONSE", error: "Beyond Presence mengirim detail sesi yang tidak lengkap." }, { status: 502 });
    }
    let roomUrl: URL;
    try {
      roomUrl = new URL(payload.livekit_url);
    } catch {
      return Response.json({ code: "PROVIDER_INVALID_RESPONSE", error: "URL room Beyond Presence tidak valid." }, { status: 502 });
    }
    if (roomUrl.protocol !== "wss:" || !payload.livekit_token) {
      return Response.json({ code: "PROVIDER_INVALID_RESPONSE", error: "Kredensial LiveKit Beyond Presence tidak valid." }, { status: 502 });
    }

    return Response.json({ provider: "beyondpresence", session: { roomUrl: payload.livekit_url, roomToken: payload.livekit_token } }, { headers: { "Cache-Control": "no-store" } });
  } catch (reason) {
    const timeout = reason instanceof Error && reason.name === "TimeoutError";
    return Response.json({ code: timeout ? "PROVIDER_TIMEOUT" : "PROVIDER_UNREACHABLE", error: timeout ? "Pembuatan sesi Beyond Presence melewati batas waktu. Coba lagi." : "Tidak dapat menghubungi Beyond Presence." }, { status: timeout ? 504 : 502 });
  }
}
