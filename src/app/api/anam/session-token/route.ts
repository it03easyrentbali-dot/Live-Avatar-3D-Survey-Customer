import { createAnamSessionToken } from "@/lib/providers/anam";
import { getActiveAvatarProvider, isProviderEnabled } from "@/lib/providers/registry";

export const dynamic = "force-dynamic";

export async function POST(): Promise<Response> {
  if (getActiveAvatarProvider() !== "anam" || !isProviderEnabled("anam")) {
    return Response.json(
      { code: "PROVIDER_DISABLED", error: "Anam AI sedang nonaktif. Pilih provider anam dan set PROVIDER_ANAM_ENABLED=true untuk mengaktifkannya." },
      { status: 403 },
    );
  }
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
    return await createAnamSessionToken();
  } catch {
    return Response.json(
      { error: "Tidak dapat menghubungi layanan Anam saat ini. Periksa koneksi internet lalu coba lagi." },
      { status: 502 },
    );
  }
}
