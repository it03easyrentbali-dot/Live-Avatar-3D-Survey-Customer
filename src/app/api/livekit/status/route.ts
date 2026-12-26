import { getLiveKitStatus } from "@/lib/livekit/registry";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return Response.json(getLiveKitStatus(), {
    headers: { "Cache-Control": "no-store" },
  });
}
