const SIMLI_API = "https://api.simli.ai";
const SIMLI_REQUEST_TIMEOUT_MS = 30_000;

export async function createSimliSession() {
  const apiKey = process.env.SIMLI_API_KEY?.trim();
  const faceId = process.env.SIMLI_FACE_ID?.trim() || process.env.FACE_ID_SIMLI?.trim();
  if (!apiKey || !faceId) {
    return Response.json({
      code: "PROVIDER_CONFIG_MISSING",
      error: "Konfigurasi Simli belum lengkap. Isi SIMLI_API_KEY dan SIMLI_FACE_ID di .env.local lalu mulai ulang server.",
    }, { status: 400 });
  }

  try {
    const headers = { "Content-Type": "application/json", "x-simli-api-key": apiKey };
    const [tokenResponse, iceResponse] = await Promise.all([
      fetch(`${SIMLI_API}/compose/token`, {
        method: "POST",
        headers,
        body: JSON.stringify({ faceId, apiVersion: "v2" }),
        cache: "no-store",
        signal: AbortSignal.timeout(SIMLI_REQUEST_TIMEOUT_MS),
      }),
      fetch(`${SIMLI_API}/compose/ice`, {
        method: "GET",
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(SIMLI_REQUEST_TIMEOUT_MS),
      }),
    ]);
    if (!tokenResponse.ok || !iceResponse.ok) {
      const status = !tokenResponse.ok ? tokenResponse.status : iceResponse.status;
      return Response.json({
        code: "PROVIDER_UPSTREAM_ERROR",
        error: `Simli tidak menerima permintaan sesi (HTTP ${status}). Periksa API key dan Face ID di dashboard Simli.`,
        upstreamStatus: status,
      }, { status: 502 });
    }

    const [tokenPayload, icePayload]: [unknown, unknown] = await Promise.all([
      tokenResponse.json().catch(() => null),
      iceResponse.json().catch(() => null),
    ]);
    const sessionToken = tokenPayload && typeof tokenPayload === "object" && "session_token" in tokenPayload
      ? tokenPayload.session_token
      : null;
    if (typeof sessionToken !== "string" || !sessionToken || !Array.isArray(icePayload) || icePayload.length === 0) {
      return Response.json({ code: "PROVIDER_INVALID_RESPONSE", error: "Simli tidak mengirim token atau konfigurasi ICE yang valid." }, { status: 502 });
    }

    return Response.json({ provider: "simli", session: { sessionToken, iceServers: icePayload } }, { headers: { "Cache-Control": "no-store" } });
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
