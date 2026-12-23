const SIMLI_API = "https://api.simli.ai";
const SIMLI_REQUEST_TIMEOUT_MS = 30_000;

export async function createSimliSession() {
  const apiKey = process.env.SIMLI_API_KEY?.trim();
  if (process.env.SIMLI_SESSION_MODE === "studio") {
    const agentId = process.env.SIMLI_AGENT_ID?.trim();
    if (!apiKey || !agentId) return Response.json({ code: "PROVIDER_CONFIG_MISSING", error: "Isi SIMLI_API_KEY dan SIMLI_AGENT_ID untuk sesi Studio." }, { status: 400 });
    try {
      const response = await fetch(`${SIMLI_API}/auto/token`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-simli-api-key": apiKey },
        body: JSON.stringify({ expiryStamp: Math.floor(Date.now() / 1000) + 120, createTranscript: true, originAllowList: ["127.0.0.1:3002", "localhost:3002", "localhost:3000", "127.0.0.1:3000"] }),
        cache: "no-store", signal: AbortSignal.timeout(SIMLI_REQUEST_TIMEOUT_MS),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) return Response.json({ code: "PROVIDER_UPSTREAM_ERROR", error: `Sesi Studio ditolak Simli (HTTP ${response.status}).` }, { status: 502 });
      if (!payload || typeof payload !== "object" || !("session_token" in payload) || typeof payload.session_token !== "string") return Response.json({ code: "PROVIDER_INVALID_RESPONSE", error: "Token Studio tidak valid." }, { status: 502 });
      return Response.json({ provider: "simli", session: { mode: "studio", sessionToken: payload.session_token, agentId } }, { headers: { "Cache-Control": "no-store" } });
    } catch {
      return Response.json({ code: "PROVIDER_UNREACHABLE", error: "Sesi Studio belum dapat dihubungi. Coba lagi." }, { status: 502 });
    }
  }
  const faceId = process.env.SIMLI_FACE_ID?.trim() || process.env.FACE_ID_SIMLI?.trim();
  if (!apiKey || !faceId) {
    return Response.json({
      code: "PROVIDER_CONFIG_MISSING",
      error: "Konfigurasi Simli belum lengkap. Isi SIMLI_API_KEY dan SIMLI_FACE_ID di .env.local lalu mulai ulang server.",
    }, { status: 400 });
  }

  try {
    const headers = { "Content-Type": "application/json", "x-simli-api-key": apiKey };
    const tokenResponse = await fetch(`${SIMLI_API}/compose/token`, {
      method: "POST",
      headers,
      body: JSON.stringify({ faceId, apiVersion: "v2" }),
      cache: "no-store",
      signal: AbortSignal.timeout(SIMLI_REQUEST_TIMEOUT_MS),
    });
    if (!tokenResponse.ok) {
      const status = tokenResponse.status;
      return Response.json({
        code: "PROVIDER_UPSTREAM_ERROR",
        error: `Simli tidak menerima permintaan sesi (HTTP ${status}). Periksa API key dan Face ID di dashboard Simli.`,
        upstreamStatus: status,
      }, { status: 502 });
    }

    const tokenPayload: unknown = await tokenResponse.json().catch(() => null);
    const sessionToken = tokenPayload && typeof tokenPayload === "object" && "session_token" in tokenPayload
      ? tokenPayload.session_token
      : null;
    if (typeof sessionToken !== "string" || !sessionToken) {
      return Response.json({ code: "PROVIDER_INVALID_RESPONSE", error: "Simli tidak mengirim token sesi yang valid." }, { status: 502 });
    }

    return Response.json({ provider: "simli", session: { sessionToken } }, { headers: { "Cache-Control": "no-store" } });
  } catch (reason) {
    if (reason instanceof Error && reason.name === "TimeoutError") {
      return Response.json({
        code: "PROVIDER_TIMEOUT",
        error: "Koneksi ke Simli melewati batas waktu saat membuat sesi. Coba lagi; jika berulang, periksa koneksi internet Anda.",
      }, { status: 504 });
    }
    return Response.json({ code: "PROVIDER_UNREACHABLE", error: "Tidak dapat menghubungi layanan Simli. Periksa koneksi lalu coba lagi." }, { status: 502 });
  }
}
