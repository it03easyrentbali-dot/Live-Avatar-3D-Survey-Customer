const TOKEN_ENDPOINT = "https://api.bithuman.ai/v1/embed-tokens/request";

export async function createBitHumanSession(fingerprint: string) {
  const apiKey = process.env.BITHUMAN_API_KEY?.trim();
  const agentCode = process.env.BITHUMAN_AGENT_CODE?.trim();
  if (!apiKey || !agentCode) {
    return Response.json({ code: "PROVIDER_CONFIG_MISSING", error: "Konfigurasi bitHuman belum lengkap. Periksa BITHUMAN_AGENT_CODE dan BITHUMAN_API_KEY di .env.local." }, { status: 400 });
  }

  try {
    const upstream = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "api-secret": apiKey },
      body: JSON.stringify({ agent_id: agentCode, fingerprint, model: "expression-2" }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    const payload: unknown = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return Response.json({ code: "PROVIDER_UPSTREAM_ERROR", error: `bitHuman menolak permintaan (HTTP ${upstream.status}). Periksa secret dan konfigurasi agent di dashboard bitHuman.`, upstreamStatus: upstream.status }, { status: 502 });
    }

    const data = payload && typeof payload === "object" && "data" in payload ? payload.data : null;
    if (!data || typeof data !== "object" || !("token" in data) || typeof data.token !== "string" || !("sid" in data) || typeof data.sid !== "string") {
      return Response.json({ code: "PROVIDER_INVALID_RESPONSE", error: "bitHuman tidak mengirim token sesi yang valid." }, { status: 502 });
    }
    return Response.json({ provider: "bithuman", session: { agentCode, token: data.token, sid: data.sid, model: "model" in data ? data.model : "expression-2" } });
  } catch {
    return Response.json({ code: "PROVIDER_UNREACHABLE", error: "Tidak dapat menghubungi layanan bitHuman. Periksa koneksi lalu coba lagi." }, { status: 502 });
  }
}
