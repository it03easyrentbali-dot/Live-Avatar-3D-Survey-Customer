import { buildAnamSystemPrompt } from "@/lib/anam-prompt";

export async function createAnamSessionToken(): Promise<Response> {
  const apiKey = process.env.ANAM_API_KEY?.trim();
  const personaId = process.env.ANAM_PERSONA_ID?.trim();
  const upstream = await fetch("https://api.anam.ai/v1/auth/session-token", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ personaConfig: { personaId, systemPrompt: buildAnamSystemPrompt() } }),
    cache: "no-store",
  });
  const payload: unknown = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    const detail = payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string"
      ? payload.message
      : `Anam menolak permintaan (HTTP ${upstream.status}).`;
    return Response.json({ error: `Sesi avatar belum dapat dibuat. ${detail}` }, { status: 502 });
  }
  if (!payload || typeof payload !== "object" || !("sessionToken" in payload) || typeof payload.sessionToken !== "string" || !payload.sessionToken) {
    return Response.json({ error: "Anam mengirim respons tanpa session token yang valid." }, { status: 502 });
  }
  return Response.json({ sessionToken: payload.sessionToken });
}
