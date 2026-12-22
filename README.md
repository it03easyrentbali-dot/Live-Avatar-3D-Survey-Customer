# Easy Rent Bali AI Avatar Benchmark

Standalone local benchmark for Easy Rent Bali live avatar candidates. Progress is 3/4: Anam and bitHuman are retained, Simli Realistic Male is the active streaming-avatar candidate, and Hedra is pending.

## Architecture

- Next.js App Router serves the customer simulation and provider Route Handlers on the same local origin.
- Development and production builds use Next.js Webpack mode because Turbopack's worker port is blocked in the current host sandbox.
- `GET /api/avatar/providers` exposes four public provider statuses without credentials. `POST /api/avatar/session` applies the active-provider and enabled-provider guard before routing.
- Anam retains its official `@anam-ai/js-sdk` adapter and legacy token route. Its API key is server-only.
- bitHuman uses the documented server-side embed-token API and embeds Kadek's official cross-origin iframe. `BITHUMAN_API_KEY` is server-only; only a short-lived embed token is returned to the browser.
- Simli uses the documented Compose token and ICE endpoints from a server-only adapter. `SIMLI_API_KEY` never enters the browser; only the short-lived session token and ICE configuration needed by WebRTC are returned.
- The Simli renderer uses `simli-client` and sends the permitted microphone track to Simli for avatar lip-sync. Simli alone does not provide STT/LLM/TTS, so this integration is **not** an AI conversation or full-duplex voice agent. Transcript and assistant replies are unavailable.
- bitHuman's cross-origin embed does not expose live transcript, speaking/listening events or parent-controlled mute. The widget explains these limits and removes the iframe on close/unmount.
- The server builds the assistant system prompt from the local rental knowledge module. All displayed prices and example policies are development placeholders.

## Project structure

```text
src/
  app/
    api/avatar/providers/route.ts    Public benchmark status, no secrets
    api/avatar/session/route.ts      Guarded active-provider routing
    api/anam/session-token/route.ts  Backward-compatible guarded Anam route
    globals.css                     Responsive customer and avatar UI
    layout.tsx                      Document metadata and root styles
    page.tsx                         Easy Rent Bali customer simulation
  components/avatar/
    EasyRentAvatarWidget.tsx         Anam SDK stream, transcript, controls, cleanup
    EasyRentBitHumanWidget.tsx       bitHuman embed, session cleanup and UI
    EasyRentSimliWidget.tsx          Simli WebRTC video, mic lip-sync and cleanup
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

5. Open <http://localhost:3000> and select **Bicara dengan Asisten Easy Rent**. Grant microphone access to send audio for Simli lip-sync. The current Simli integration does not answer spoken questions.

To configure bitHuman instead, set `ACTIVE_AVATAR_PROVIDER=bithuman`, `PROVIDER_BITHUMAN_ENABLED=true`, and add `BITHUMAN_AGENT_CODE` plus `BITHUMAN_API_KEY`.

To activate Anam instead, set `ACTIVE_AVATAR_PROVIDER=anam`, `PROVIDER_ANAM_ENABLED=true`, and populate `ANAM_API_KEY` plus `ANAM_PERSONA_ID`. Only one provider is routed per new session. Disabled providers return HTTP 403 `PROVIDER_DISABLED`; missing credentials return HTTP 400 `PROVIDER_CONFIG_MISSING`. Restart `bun run dev` after changing `.env.local`.

## Rental knowledge

Edit `src/data/easyrent-knowledge.ts` to update vehicle classes, placeholder daily rates, delivery examples, document notes, and the rental process. Replace every development value with approved company information before any customer-facing use. The assistant prompt is assembled in `src/lib/anam-prompt.ts`; it instructs the persona not to invent unsupported prices or terms.

## Review checklist

- [ ] `.env.local` contains only the private provider credentials needed for the selected candidate and is not staged.
- [ ] The page works at desktop and tablet widths; the floating assistant opens the same widget as the main CTA.
- [ ] Microphone permission prompt begins from the customer's click; denial is explained and can be retried.
- [ ] The selected provider opens its avatar. For Simli, verify mic permission, first-frame time, stream stability, and lip-sync to the user's voice. Do not treat this as duplex conversation.
- [ ] If testing spoken AI answers or interruption/barge-in, provide and validate a separate supported STT/LLM/TTS or realtime conversational backend first.
- [ ] Closing the bitHuman panel, pressing Escape, navigating away, and unmounting remove the iframe. Parent transcript and provider speaking state are unavailable across the iframe boundary.
- [ ] Anam standby retains its SDK transcript, mute/unmute, greeting, and cleanup behavior when explicitly enabled.
- [ ] Confirm every development placeholder in `src/data/easyrent-knowledge.ts` with Easy Rent before presenting rates as real.
- [ ] Run `bun run lint`, `bunx tsc --noEmit`, and `bun run build`.
- [ ] Smoke-test `/`, `GET /api/avatar/providers`, the selected provider session route, and the disabled-provider guard locally.

## Simli Candidate 3/4

The official `simli-client@3.2.0` package is installed and its declaration file was inspected before integration. The route calls `POST https://api.simli.ai/compose/token` and `GET https://api.simli.ai/compose/ice` using `x-simli-api-key`; credentials stay in the server route. The browser uses the SDK's `SimliClient`, `start`, `stop`, `on("start" | "speaking" | "silent" | "error")`, and `listenToMediastreamTrack` APIs.

`SIMLI_API_KEY` and `SIMLI_FACE_ID` were absent from the local environment inventory during this run. Therefore the provider session, first rendered frame, mic permission, lip-sync quality, stability, and measured latency are **BLOCKED / NOT TESTED** until the team adds authorized Simli credentials locally. The UI measures click-to-first-frame when a session succeeds; no latency score is claimed without that observation. Simli's streaming avatar does not supply a conversational AI backend in this integration.

Local checks on 2026-12-22: `GET /` returned 200 and the desktop customer page rendered in the browser; `GET /api/avatar/providers` returned four providers at progress 3/4 with Simli active and no secret-shaped fields; `POST /api/avatar/session` returned 400 `PROVIDER_CONFIG_MISSING`. Clicking the CTA with `ready=false` showed the configuration error before opening a mic prompt or sending a session request. Browser QA and the temporary dev server were closed afterward.

### Latest local bitHuman check (2026-12-22)

The page returned HTTP 200 and one server-side bitHuman token request returned HTTP 200 with a valid response shape. A later browser-triggered token request timed out, so the Kadek iframe, microphone, and voice conversation were not verified. No token or SID was recorded. The temporary dev server and browser QA session were stopped after the check.

## Local-only boundary

This project has no external database and has no deployment configuration. It is intended for local development and team review only.
