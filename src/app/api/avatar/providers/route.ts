import { getProviderSummaries } from "@/lib/providers/registry";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return Response.json(getProviderSummaries(), { headers: { "Cache-Control": "no-store" } });
}
