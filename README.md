# Easy Rent Bali AI Avatar Benchmark

Standalone local benchmark for Easy Rent Bali live avatar candidates. Evaluation coverage is 4/4: Anam, bitHuman and Simli are retained; Beyond Presence is the current fourth live candidate. Hedra remains documented as a separate asynchronous-video assessment. This does not mean all four passed live acceptance. The existing local provider selection is preserved.

## Architecture

- Next.js App Router serves the customer simulation and provider Route Handlers on the same local origin.
- Development and production builds use Next.js Webpack mode because Turbopack's worker port is blocked in the current host sandbox.
- `GET /api/avatar/providers` exposes four public provider statuses without credentials. `POST /api/avatar/session` applies the active-provider and enabled-provider guard before routing.
- Anam retains its official `@anam-ai/js-sdk` adapter and legacy token route. Its API key is server-only.
- bitHuman uses the documented server-side embed-token API and embeds Kadek's official cross-origin iframe. `BITHUMAN_API_KEY` is server-only; only a short-lived embed token is returned to the browser.
- Simli uses the Compose token endpoint and LiveKit transport. `SIMLI_API_KEY` never enters the browser; only the short-lived session token is returned.
- `POST /api/avatar/chat` connects Simli's text panel to EasyRent Luna through the verified Responses API. Luna credentials stay server-side; browser history is limited and held only in memory.
- Beyond Presence uses the official `POST /v1/livekit-rooms` API and LiveKit JS client. The API key stays server-side; the short-lived LiveKit room token is returned to the browser for the WebRTC connection.
- `GET /api/avatar/beyondpresence/agents` lists only agent ID, name, avatar ID, and language to help configure the local agent. It never returns prompts or credentials.
- The Simli renderer uses `simli-client` for avatar preview. Microphone capture and forwarding are disabled: sending customer speech to this audio-driven renderer only reproduces that speech. A separate conversational backend must provide assistant audio before voice-agent testing can pass.
- bitHuman's cross-origin embed does not expose live transcript, speaking/listening events or parent-controlled mute. The widget explains these limits and removes the iframe on close/unmount.
- The server builds the assistant system prompt from the local rental knowledge module. All displayed prices and example policies are development placeholders.

## Project structure

```text
src/
  app/
    api/avatar/providers/route.ts    Public benchmark status, no secrets
    api/avatar/session/route.ts      Guarded active-provider routing
    api/avatar/beyondpresence/agents/route.ts  Safe agent setup metadata
    api/avatar/chat/route.ts         Guarded Luna text conversation
    api/anam/session-token/route.ts  Backward-compatible guarded Anam route
    globals.css                     Responsive customer and avatar UI
    layout.tsx                      Document metadata and root styles
    page.tsx                         Easy Rent Bali customer simulation
  components/avatar/
    EasyRentAvatarWidget.tsx         Anam SDK stream, transcript, controls, cleanup
    EasyRentBitHumanWidget.tsx       bitHuman embed, session cleanup and UI
    EasyRentSimliWidget.tsx          Simli preview, Luna text chat and cleanup
    EasyRentBeyondPresenceWidget.tsx LiveKit avatar, mic, transcript events and cleanup
  data/
    easyrent-knowledge.ts            Editable development prices and rental SOP
  lib/
    anam-prompt.ts                   Indonesian-first prompt with English switching
    providers/                       Registry, guards, and provider adapters
```

## Local setup

1. Install Bun 1.4 or later.
2. Copy `.env.example` to `.env.local` and configure one provider at a time. To configure Simli:

   ```env
   ACTIVE_AVATAR_PROVIDER=simli
   PROVIDER_BITHUMAN_ENABLED=false
   PROVIDER_SIMLI_ENABLED=true
   SIMLI_API_KEY=your_server_side_secret
   SIMLI_FACE_ID=your_simli_face_id
   ```

4. Install dependencies and start the local app:

   ```bash
   bun install
   bun run dev
   ```

5. Open <http://localhost:3000> and select **Bicara dengan Asisten Easy Rent**. For Simli, configure the Luna variables below, then type a question or use a chip. The current Simli flow does not capture microphone audio or produce assistant speech.

To configure bitHuman instead, set `ACTIVE_AVATAR_PROVIDER=bithuman`, `PROVIDER_BITHUMAN_ENABLED=true`, and add `BITHUMAN_AGENT_CODE` plus `BITHUMAN_API_KEY`.

To activate Anam instead, set `ACTIVE_AVATAR_PROVIDER=anam`, `PROVIDER_ANAM_ENABLED=true`, and populate `ANAM_API_KEY` plus `ANAM_PERSONA_ID`. Only one provider is routed per new session. Disabled providers return HTTP 403 `PROVIDER_DISABLED`; missing credentials return HTTP 400 `PROVIDER_CONFIG_MISSING`. Restart `bun run dev` after changing `.env.local`.

To configure Beyond Presence, save `API_KEY_BEYOND_PRESENCE` (or `BEYOND_PRESENCE_API_KEY`) in `.env.local`, set `PROVIDER_BEYONDPRESENCE_ENABLED=true`, and set `ACTIVE_AVATAR_PROVIDER=beyondpresence`. After restarting the server, open `http://localhost:3000/api/avatar/beyondpresence/agents`. If the list is empty, first create a Managed Agent in Beyond Presence Studio and configure its avatar, LLM, voice, and prompt there. Then choose its ID from the local endpoint response and set `BEYOND_PRESENCE_AGENT_ID`. The key alone cannot select or create an agent. The launch button requests microphone permission from the customer click and then creates a LiveKit room. Close/Escape/pagehide disconnect LiveKit and stop the local mic track.

## Rental knowledge

Edit `src/data/easyrent-knowledge.ts` to update vehicle classes, placeholder daily rates, delivery examples, document notes, and the rental process. Replace every development value with approved company information before any customer-facing use. The assistant prompt is assembled in `src/lib/anam-prompt.ts`; it instructs the persona not to invent unsupported prices or terms.

## Review checklist

- [ ] `.env.local` contains only the private provider credentials needed for the selected candidate and is not staged.
- [ ] The page works at desktop and tablet widths; the floating assistant opens the same widget as the main CTA.
- [ ] Anam microphone permission begins from the customer's click; Simli text chat does not request microphone access.
- [ ] Beyond Presence key is saved locally, key verification and agent list work, and an existing agent ID is configured before a live room is created.
- [ ] Beyond Presence video/audio render, microphone works, Mute/Unmute changes the published track, and closing disconnects the local room and microphone. Confirm vendor-side duration in Studio because the public API contract has no documented end-session route.
- [ ] LiveKit transcript entries appear only if the Managed Agent publishes transcription; otherwise inspect the conversation transcript in Beyond Presence Studio.
- [ ] The selected provider opens its avatar. For Simli, verify preview rendering and that no microphone permission is requested. Luna text answers work through the question form and chips; voice remains blocked pending a speech backend.
- [ ] If testing spoken AI answers or interruption/barge-in, provide and validate a separate supported STT/LLM/TTS or realtime conversational backend first.
- [ ] Closing the bitHuman panel, pressing Escape, navigating away, and unmounting remove the iframe. Parent transcript and provider speaking state are unavailable across the iframe boundary.
- [ ] Anam standby retains its SDK transcript, mute/unmute, greeting, and cleanup behavior when explicitly enabled.
- [ ] Confirm every development placeholder in `src/data/easyrent-knowledge.ts` with Easy Rent before presenting rates as real.
- [ ] Run `bun run lint`, `bunx tsc --noEmit`, and `bun run build`.
- [ ] Smoke-test `/`, `GET /api/avatar/providers`, the selected provider session route, and the disabled-provider guard locally.

## Simli Candidate 3/4

The official `simli-client@3.2.0` package is installed and its declaration file was inspected before integration. The route calls `POST https://api.simli.ai/compose/token` using `x-simli-api-key`; credentials stay in the server route. The browser uses the SDK's LiveKit transport, `SimliClient`, `start`, `stop`, `on("start" | "speaking" | "silent" | "error")` APIs. LiveKit mode does not require P2P ICE credentials. Microphone forwarding is disabled to avoid reproducing customer speech; the old SDK audio guard is retained for reference until assistant audio is integrated.

Use `SIMLI_FACE_ID` for the selected avatar. Existing local setups using `FACE_ID_SIMLI` are accepted as an alias. The UI measures click-to-first-frame when a session succeeds; no latency score is claimed without that observation. Simli's streaming avatar does not supply a conversational AI backend in this integration.

Local checks on 2026-12-22: `.env.local` had both Simli values configured; the adapter accepts `SIMLI_FACE_ID` and the existing alias `FACE_ID_SIMLI`. `GET /api/avatar/providers` reported Simli enabled and ready. `POST /api/avatar/session` returned HTTP 200. One request hit the former 12-second upstream timeout and returned 502; the route now allows 30 seconds and returns a distinct 504 `PROVIDER_TIMEOUT` if Simli still does not respond. A retry returned HTTP 200. On 2026-12-23, the browser displayed an avatar frame in one session after about 19.5 seconds, while another session hit Simli's SDK connection timeout. The client uses the documented LiveKit transport instead of P2P, suppresses SDK error logs that included session identifiers in Next.js' development overlay, and explicitly starts the remote audio element at the first avatar frame. If Chrome blocks autoplay, the panel shows `Aktifkan suara avatar`. A follow-up guard drops microphone sends after the signaling WebSocket closes. No duplex conversation is provided by this integration. The local dev server remains available for manual testing at <http://127.0.0.1:3002>.

### Latest local bitHuman check (2026-12-22)

The page returned HTTP 200 and one server-side bitHuman token request returned HTTP 200 with a valid response shape. A later browser-triggered token request timed out, so the Kadek iframe, microphone, and voice conversation were not verified. No token or SID was recorded. The temporary dev server and browser QA session were stopped after the check.

## Local-only boundary

This project has no external database and has no deployment configuration. It is intended for local development and team review only.

### Simli microphone echo correction (2026-12-23)

The previous implementation forwarded customer microphone audio to Simli, so the avatar repeated the customer voice. Autoplay changes did not address this cause. Microphone capture and forwarding have now been removed from the Simli flow; the panel explicitly displays preview-only status. Existing Anam configuration does not expose a standalone EasyRent Luna endpoint. Assistant responses, assistant voice, transcript and duplex remain **BLOCKED** until a conversational API is supplied and integrated.

### EasyRent Luna integration (2026-12-23)

Configure server-only `LUNA_API_BASE_URL`, `LUNA_API_KEY`, and `LUNA_MODEL` in `.env.local`. The server calls the verified `/v1/responses` contract with the rental knowledge prompt; only the reply text reaches the client. The Simli panel supports typed questions and working question chips, shows a transcript, and cancels pending chat on close. No database or production deployment is involved.

Gateway verification: Bun requests to `/v1/models` and `/v1/responses` returned HTTP 200; `gpt-6-luna` is listed. Python requests were rejected by Cloudflare (403 / 1010), so that result does not establish a gateway outage. `/v1/audio/speech` returned HTTP 404. Luna text integration does not supply TTS or STT; voice output, microphone conversation and duplex remain **BLOCKED** pending a supported speech service. Customer microphone audio is never sent to Simli as assistant speech.

Local QA after integration: lint, typecheck and build passed; actual localhost chat returned HTTP 200 with a Luna reply, invalid messages returned 400, and foreign origin returned 403. Browser QA clicked the Avanza chip and observed user/Luna transcript entries and the reply identifying rates as development placeholders. One avatar frame was observed (UI click-to-frame about 3.2 seconds in that run only). The QA panel/session were closed; the local server stays available for manual tests. No voice/duplex acceptance is claimed.

### Saved Studio voice mode (2026-12-23)

Set `SIMLI_SESSION_MODE=studio` and `SIMLI_AGENT_ID` to the saved Lukas agent ID from its Studio page URL (not its Face ID). Keep `SIMLI_API_KEY` server-only. The app mints a 120-second Auto token with a localhost origin allowlist, then connects to the same `/auto/webrtc/p2p?model=trinity2` protocol published by the Studio frontend. The agent handles microphone speech and its configured ElevenLabs voice; customer microphone audio is sent through the agent microphone transceiver, never the raw lip-sync input. Close, Escape, unmount and pagehide send stop and release media. `SIMLI_SESSION_MODE=preview` retains the standalone renderer and company-Luna text chat.

Compatibility note: Simli marks Auto deprecated, although Studio still uses it. This isolated adapter exists specifically to reuse the tested saved Studio agent in the local benchmark. Its protocol was checked against current public Studio frontend source and official Auto token docs; review it when upgrading. Studio agent settings are not modified by this app.

Provider identity: read-only API verification found the saved Lukas agent uses `llm_provider=openai`, model label `gpt-6-luna`, and ElevenLabs. It has no custom LLM endpoint, so it is not verified to use the company gateway. The separate text fallback does use `LUNA_API_BASE_URL`. Studio voice follows its saved prompt; the local rental knowledge file is not automatically injected into the saved agent.

Studio voice QA: lint, TypeScript and build passed; localhost session route returned HTTP 200 with Studio mode and an ephemeral token. A browser with synthetic microphone permission rendered the 768×768 avatar, attached one remote audio track (`paused=false`, media readyState 4), and received the configured Indonesian greeting in live captions. Mute changed the button to Unmute while remote audio remained playing; closing removed the dialog and cleared both media elements. The named QA browser was closed. Physical speaker quality, natural spoken answers, interruption, and duplex remain manual acceptance items; a synthetic microphone does not verify those.

## Hedra asynchronous-video assessment (historical)

The historical `GET /api/avatar/hedra/assessment` route returns public capability/setup flags, never credentials. Hedra is no longer part of the active provider registry: its verified Avatar contract creates asynchronous image/audio-to-video jobs rather than a verified live voice session. Disabled providers still return 403.

Official sources checked on 2026-12-23:
- https://api.hedra.com/v3/models/hedra-avatar
- https://api.hedra.com/v3/models/hedra-avatar/openapi.json
- https://www.hedra.com/docs/pages/developer/v3/authentication
- https://www.hedra.com/docs/pages/developer/v3/model-jobs

For a separate generated-video test, create a Hedra v3 key in its console and store only in ignored `.env.local` as `HEDRA_API_KEY`. Direct HTTP v3 uses `Authorization: Key <key_id>:<secret>`. Prepare an authorized cartoon female start image and voice audio, and review the model estimate/API wallet before submitting a paid job. Required model inputs are `start_image`, `audio`, `prompt`, `aspect_ratio`, and `resolution`. No generation was submitted by this assessment; generation, visual quality, lip-sync and voice acceptance remain NOT TESTED. A job-status SSE stream does not establish realtime media or duplex capability.

The feature branch starts from updated main and carries the later Simli Studio voice fixes that were not included in the initial merged Simli PR. Existing provider credentials and active Simli setup are retained.

Hedra assessment QA: lint, typecheck and build passed; provider status HTTP 200 reported four candidates and Simli still selected; assessment HTTP 200 reported missing key and generation untested; disabled Anam HTTP 403. Hedra route checks returned 403 disabled, 400 naming HEDRA_API_KEY when missing, and 501 for unsupported live capability with a synthetic configuration (no vendor call). Browser opened and closed the assessment panel, displayed the blocker/setup instructions and created zero media elements. QA browser closed. The later Beyond Presence implementation replaces Hedra in the active four-candidate matrix; the Hedra assessment route and assets remain for historical comparison.

### Ayu image/audio trial (2026-12-23)

The user supplied Ayu's cartoon reference and a 7.42-second mono MP3 (24 kHz). Local reference files are under `public/benchmark/hedra/`; the assessment panel displays the static image and a manually controlled audio player. These are input assets, not generated video. Both inputs were uploaded successfully (HTTP 201). The verified 540p, 3:4 job estimate was US$0.185715. A single submit was refused with HTTP 402 `INSUFFICIENT_BALANCE` (API balance US$0); no job was created. Generation quality and lip-sync remain untested.

Fund the API wallet at https://www.hedra.com/develop/billing before requesting another submission. This task did not fund the account. Upload URLs expire; re-upload the original local files before retrying if necessary. Signed URLs, credentials, and raw provider responses remain in ignored local task state and are never committed. The localhost panel never automatically submits or retries jobs.

QA preview Ayu: image loaded, MP3 duration 7.42s and browser playback state playing; billing blocker visible, zero video elements. Lint, TypeScript and build pass. Actual speaker perception/output lip-sync are not claimed. Named QA browser closed.

## Candidate 4/4: Beyond Presence Managed Agent

Official docs verified `GET /v1/auth/verify`, `GET /v1/agents`, and `POST /v1/livekit-rooms`. Live room creation requires a server-side API key and existing `agent_id`; the response supplies a LiveKit URL and room token. Browser connects using `livekit-client@2.26.3`. The adapter validates the response shape and only returns the short-lived LiveKit credentials required by the browser. Error responses never include raw vendor bodies.

The local widget requests microphone permission from the customer click, attaches remote video/audio, listens for LiveKit transcription events when published by the agent, offers mic mute and stops local media/disconnects the room on close, Escape, pagehide, and unmount. Beyond Presence does not document a delete/end-session API in its public OpenAPI contract; vendor-side termination and billing duration therefore require confirmation in Studio and depend on agent session limits.

**PASS key validation:** official `GET /v1/auth/verify` returned HTTP 204. Official `GET /v1/agents?limit=50` returned HTTP 200 with an empty list. No key or agent details were logged. **BLOCKED session:** there is no existing Managed Agent and `BEYOND_PRESENCE_AGENT_ID` is not configured; the local session route returns HTTP 400 `PROVIDER_CONFIG_MISSING` naming only that missing variable. No live room was created and no credits were consumed.

**NOT TESTED:** live room creation, browser media render, microphone permission, duplex voice, transcript delivery, lip-sync, latency, and vendor-side session cleanup. Keep the Hedra async video assessment and Ayu source assets as historical comparison material, not as a live candidate.
