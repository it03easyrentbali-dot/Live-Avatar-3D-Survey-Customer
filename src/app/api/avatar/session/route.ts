import { createAnamSessionToken } from "@/lib/providers/anam";
import { createBitHumanSession } from "@/lib/providers/bithuman";
import { createSimliSession } from "@/lib/providers/simli";
import { createBeyondPresenceSession } from "@/lib/providers/beyondpresence";
import { getActiveAvatarProvider, isProviderEnabled, providerCredentialsReady } from "@/lib/providers/registry";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const provider = getActiveAvatarProvider();
  if (!provider || !isProviderEnabled(provider)) {
    return Response.json({ code: "PROVIDER_DISABLED", error: "Provider avatar aktif belum diaktifkan atau konfigurasinya belum lengkap." }, { status: 403 });
  }
  if (!providerCredentialsReady(provider)) {
    const names = provider === "anam"
      ? ["ANAM_API_KEY", "ANAM_PERSONA_ID"]
      : provider === "bithuman"
        ? ["BITHUMAN_API_KEY", "BITHUMAN_AGENT_CODE"]
        : provider === "beyondpresence" ? ["BEYOND_PRESENCE_API_KEY", "BEYOND_PRESENCE_AGENT_ID"]
        : process.env.SIMLI_SESSION_MODE === "studio" ? ["SIMLI_API_KEY", "SIMLI_AGENT_ID"] : ["SIMLI_API_KEY", "SIMLI_FACE_ID"];
    const missing = names.filter((name) => {
      if (name === "SIMLI_FACE_ID" && process.env.FACE_ID_SIMLI?.trim()) return false;
      if (name === "BEYOND_PRESENCE_API_KEY" && process.env.API_KEY_BEYOND_PRESENCE?.trim()) return false;
      return !process.env[name]?.trim();
    });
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
  if (provider === "simli") return createSimliSession();
  return createBeyondPresenceSession();
}
