import { listBeyondPresenceAgents } from "@/lib/providers/beyondpresence";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return listBeyondPresenceAgents();
}
