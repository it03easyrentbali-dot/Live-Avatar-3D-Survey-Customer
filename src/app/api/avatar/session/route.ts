import { createAnamSessionToken } from "@/lib/providers/anam";
import { createBitHumanSession } from "@/lib/providers/bithuman";
import { getActiveAvatarProvider, isProviderEnabled, missingProviderCredentials, providerCredentialsReady } from "@/lib/providers/registry";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const provider = getActiveAvatarProvider();
  if (!provider || !isProviderEnabled(provider)) {
    return Response.json({ code: "PROVIDER_DISABLED", error: "Provider avatar aktif belum diaktifkan atau konfigurasinya belum lengkap." }, { status: 403 });
  }
  if (!providerCredentialsReady(provider)) {
    const missing = missingProviderCredentials(provider);
    return Response.json({ code: "PROVIDER_CONFIG_MISSING", error: `Konfigurasi provider belum lengkap (${missing.join(", ")}). Isi .env.local lalu mulai ulang server.` }, { status: 400 });
  }
  if (provider === "anam") return createAnamSessionToken();
  if (provider === "bithuman") {
    const body: unknown = await request.json().catch(() => ({}));
    const fingerprint = body && typeof body === "object" && "fingerprint" in body && typeof body.fingerprint === "string" ? body.fingerprint : "";
    if (!fingerprint || fingerprint.length > 160) {
      return Response.json({ code: "INVALID_REQUEST", error: "Fingerprint sesi tidak valid." }, { status: 400 });
    }
    return createBitHumanSession(fingerprint);
  }
  if (provider === "simli") return Response.json({ code: "PROVIDER_DISABLED", error: "Simli tersedia di branch kandidat 2/4." }, { status: 403 });
  if (provider === "protoface") {
    return Response.json({ provider, session: { embedId: process.env.PROTOFACE_EMBED_ID?.trim() } }, { headers: { "Cache-Control": "no-store" } });
  }
  return Response.json({ code: "PROVIDER_UNSUPPORTED", error: "Provider avatar aktif tidak tersedia dalam matriks benchmark." }, { status: 403 });
}
