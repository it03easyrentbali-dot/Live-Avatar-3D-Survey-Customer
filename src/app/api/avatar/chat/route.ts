import { buildAnamSystemPrompt } from "@/lib/anam-prompt";
import { canRunProvider } from "@/lib/providers/registry";

type Message = { role: "user" | "assistant"; content: string };

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  const requestUrl = new URL(request.url);
  const expectedOrigin = `${requestUrl.protocol}//${request.headers.get("host") ?? requestUrl.host}`;
  if (origin && origin !== expectedOrigin) {
    return Response.json({ code: "INVALID_ORIGIN", error: "Permintaan harus berasal dari aplikasi lokal ini." }, { status: 403 });
  }
  if (!canRunProvider("simli")) {
    return Response.json({ code: "PROVIDER_DISABLED", error: "Provider Simli belum aktif atau belum lengkap." }, { status: 403 });
  }
  const baseUrl = process.env.LUNA_API_BASE_URL?.trim();
  const apiKey = process.env.LUNA_API_KEY?.trim();
  const model = process.env.LUNA_MODEL?.trim();
  if (!baseUrl || !apiKey || !model) {
    return Response.json({ code: "LUNA_CONFIG_MISSING", error: "Isi konfigurasi Luna di .env.local lalu mulai ulang server." }, { status: 400 });
  }
  const raw = await request.text();
  if (raw.length > 24_000) return Response.json({ error: "Percakapan terlalu panjang." }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch {
    return Response.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }
  const messages = body && typeof body === "object" && "messages" in body ? body.messages : null;
  if (!Array.isArray(messages) || !messages.length || messages.length > 12 || messages.some((message: unknown) =>
    !message || typeof message !== "object" || !("role" in message) || !("content" in message) ||
    (message.role !== "user" && message.role !== "assistant") || typeof message.content !== "string" ||
    !message.content.trim() || message.content.length > 2_000
  ) || messages.at(-1)?.role !== "user") {
    return Response.json({ code: "INVALID_MESSAGES", error: "Kirim pertanyaan maksimal 2.000 karakter." }, { status: 400 });
  }
  try {
    const apiRoot = baseUrl.replace(/\/+$/, "").replace(/\/v1$/, "");
    const response = await fetch(`${apiRoot}/v1/responses`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, instructions: buildAnamSystemPrompt(), input: (messages as Message[]).map(({ role, content }) => ({ role, content })), stream: false, store: false, max_output_tokens: 500 }),
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(60_000)]),
    });
    if (!response.ok) {
      return Response.json({ code: "LUNA_UPSTREAM_ERROR", error: `Luna belum dapat menjawab (HTTP ${response.status}). Coba lagi.`, upstreamStatus: response.status }, { status: 502 });
    }
    const payload: unknown = await response.json();
    const text = extractReply(payload);
    if (!text) return Response.json({ code: "LUNA_INVALID_RESPONSE", error: "Luna belum mengirim jawaban teks yang valid." }, { status: 502 });
    return Response.json({ reply: text, audioAvailable: false }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ code: "LUNA_UNREACHABLE", error: "Koneksi ke Luna terputus atau melewati batas waktu. Coba lagi." }, { status: 502 });
  }
}

function extractReply(payload: unknown): string {
  if (!payload || typeof payload !== "object" || !("output" in payload) || !Array.isArray(payload.output)) return "";
  return payload.output.flatMap((item: unknown) => {
    if (!item || typeof item !== "object" || !("type" in item) || item.type !== "message" || !("content" in item) || !Array.isArray(item.content)) return [];
    return item.content.flatMap((part: unknown) => part && typeof part === "object" && "type" in part && part.type === "output_text" && "text" in part && typeof part.text === "string" ? [part.text] : []);
  }).join("\n").trim();
}
