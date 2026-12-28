import type { LiveKitProviderId } from "@/lib/livekit/types";

/**
 * Locked branch fallback provider for `feat/livekit-2-simli`.
 * Head of IT only needs to `git checkout feat/livekit-2-simli` and run `npm run dev`
 * without manually changing `ACTIVE_LIVEKIT_PROVIDER` in `.env.local`.
 */
export const BRANCH_DEFAULT_LIVEKIT_PROVIDER: LiveKitProviderId = "simli";

export const BRANCH_IMPLEMENTED_PROVIDERS: ReadonlySet<LiveKitProviderId> = new Set([
  "simli",
]);

export const SIMLI_AGENT_NAME = "easyrent-simli";

export const UNIFORM_GREETING = "Hey selamat datang, apakah ada yang bisa dibantu?";

export const MANDATORY_TEST_QUESTIONS = [
  "Berapa harga sewa Avanza lepas kunci dan dengan sopir?",
  "Apakah ada layanan antar jemput ke Bandara Ngurah Rai?",
  "What are the requirements for foreigners to rent a car?",
] as const;

export const CREDENTIAL_TEMPLATE_FILE = "template_kredensial_lokal_jangan_di_commit.md";
