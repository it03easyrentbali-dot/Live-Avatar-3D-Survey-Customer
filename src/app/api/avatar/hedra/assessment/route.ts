import { getHedraAssessment } from "@/lib/providers/hedra";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return Response.json(getHedraAssessment(), { headers: { "Cache-Control": "no-store" } });
}
