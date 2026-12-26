import { BRANCH_IMPLEMENTED_PROVIDERS } from "@/lib/livekit/branch-config";
import { getActiveLiveKitProvider, getProviderSummary } from "@/lib/livekit/registry";
import { createSpatialRealLiveKitSession } from "@/lib/livekit/spatialreal";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  const requestUrl = new URL(request.url);
  const expectedOrigin = `${requestUrl.protocol}//${request.headers.get("host") ?? requestUrl.host}`;
  if (origin && origin !== expectedOrigin) {
    return Response.json(
      { code: "INVALID_ORIGIN", error: "Permintaan harus berasal dari aplikasi lokal ini." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { provider } = getActiveLiveKitProvider();
  if (!BRANCH_IMPLEMENTED_PROVIDERS.has(provider)) {
    const summary = getProviderSummary(provider);
    return Response.json(
      {
        code: "BRANCH_PROVIDER_MISMATCH",
        provider,
        error: `Kandidat ${summary.name} tersedia di branch ${summary.branchName}. Pindah ke branch tersebut untuk mengujinya.`,
      },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (provider === "spatialreal") {
    return createSpatialRealLiveKitSession();
  }

  return Response.json(
    { code: "PROVIDER_UNSUPPORTED", error: "Provider LiveKit tidak dikenali pada branch ini." },
    { status: 400, headers: { "Cache-Control": "no-store" } },
  );
}
