import { buildAnamSystemPrompt } from "@/lib/anam-prompt";

export const dynamic = "force-dynamic";

export async function POST(): Promise<Response> {
  const apiKey = process.env.ANAM_API_KEY?.trim();
  const personaId = process.env.ANAM_PERSONA_ID?.trim();
  const missing = [
    !apiKey && "ANAM_API_KEY",
    !personaId && "ANAM_PERSONA_ID",
  ].filter((value): value is string => Boolean(value));

  if (missing.length > 0) {
    return Response.json(
      {
        error: `Konfigurasi belum lengkap (${missing.join(", ")}). Isi nilai tersebut di file .env.local, lalu mulai ulang server development.`,
      },
      { status: 400 },
    );
  }

  try {
    const upstream = await fetch("https://api.anam.ai/v1/auth/session-token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        personaConfig: {
          personaId,
          systemPrompt: buildAnamSystemPrompt(),
        },
      }),
      cache: "no-store",
    });
    const responseText = await upstream.text();
    let payload: unknown;
    try {
      payload = responseText ? JSON.parse(responseText) : {};
    } catch {
      payload = {};
    }

    if (!upstream.ok) {
      const detail =
        payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string"
          ? payload.message
          : payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : `Anam menolak permintaan (HTTP ${upstream.status}).`;
      return Response.json(
        { error: `Sesi avatar belum dapat dibuat. ${detail}` },
        { status: 502 },
      );
    }

    if (
      !payload ||
      typeof payload !== "object" ||
      !("sessionToken" in payload) ||
      typeof payload.sessionToken !== "string" ||
      payload.sessionToken.length === 0
    ) {
      return Response.json(
        { error: "Anam mengirim respons yang tidak berisi session token. Coba lagi sebentar lagi." },
        { status: 502 },
      );
    }

    return Response.json({ sessionToken: payload.sessionToken });
  } catch {
    return Response.json(
      { error: "Tidak dapat menghubungi layanan Anam saat ini. Periksa koneksi internet lalu coba lagi." },
      { status: 502 },
    );
  }
}
