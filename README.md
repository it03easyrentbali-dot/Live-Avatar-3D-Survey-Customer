# Easy Rent Bali AI Avatar Benchmark

Standalone local benchmark for Easy Rent Bali voice avatars. Candidate 1 (Anam AI) remains available as standby; candidate 2 is bitHuman Kadek (Expression 2).

## Architecture

- Next.js App Router serves the customer simulation and provider Route Handlers on the same local origin.
- Development and production builds use Next.js Webpack mode because Turbopack's worker port is blocked in the current host sandbox.
- `GET /api/avatar/providers` exposes four public provider statuses without credentials. `POST /api/avatar/session` applies the active-provider and enabled-provider guard before routing.
- Anam retains its official `@anam-ai/js-sdk` adapter and legacy token route. Its API key is server-only.
- bitHuman uses the documented server-side embed-token API and embeds Kadek's official cross-origin iframe. `BITHUMAN_API_KEY` is server-only; only a short-lived embed token is returned to the browser.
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
  data/
    easyrent-knowledge.ts            Editable development prices and rental SOP
  lib/
    anam-prompt.ts                   Indonesian-first prompt with English switching
    providers/                       Registry, guards, and provider adapters
```

## Local setup

1. Install Bun 1.4 or later.
2. Copy `.env.example` to `.env.local` and configure bitHuman:

   ```env
   ACTIVE_AVATAR_PROVIDER=bithuman
   PROVIDER_BITHUMAN_ENABLED=true
   BITHUMAN_AGENT_CODE=A83MTM8837
   BITHUMAN_API_ENDPOINT=https://api.bithuman.ai/v1/agent/A83MTM8837
   BITHUMAN_API_KEY=your_server_side_secret
   ```

4. Install dependencies and start the local app:

   ```bash
   bun install
   bun run dev
   ```

5. Open <http://localhost:3000> and select **Bicara dengan Asisten Easy Rent**. Grant microphone access in the bitHuman embed when prompted.

To activate Anam instead, set `ACTIVE_AVATAR_PROVIDER=anam`, `PROVIDER_ANAM_ENABLED=true`, and populate `ANAM_API_KEY` plus `ANAM_PERSONA_ID`. Only one provider is routed per new session. Disabled providers return HTTP 403 `PROVIDER_DISABLED`. Restart `bun run dev` after changing `.env.local`.

## Rental knowledge

Edit `src/data/easyrent-knowledge.ts` to update vehicle classes, placeholder daily rates, delivery examples, document notes, and the rental process. Replace every development value with approved company information before any customer-facing use. The assistant prompt is assembled in `src/lib/anam-prompt.ts`; it instructs the persona not to invent unsupported prices or terms.

## Review checklist

- [ ] `.env.local` contains only the private provider credentials needed for the selected candidate and is not staged.
- [ ] The page works at desktop and tablet widths; the floating assistant opens the same widget as the main CTA.
- [ ] Microphone permission prompt begins from the customer's click; denial is explained and can be retried.
- [ ] The selected bitHuman session displays Kadek and supports voice conversation in the embed; verify the provider's internal mute controls.
- [ ] Closing the bitHuman panel, pressing Escape, navigating away, and unmounting remove the iframe. Parent transcript and provider speaking state are unavailable across the iframe boundary.
- [ ] Anam standby retains its SDK transcript, mute/unmute, greeting, and cleanup behavior when explicitly enabled.
- [ ] Confirm every development placeholder in `src/data/easyrent-knowledge.ts` with Easy Rent before presenting rates as real.
- [ ] Run `bun run lint`, `bunx tsc --noEmit`, and `bun run build`.
- [ ] Smoke-test `/`, `GET /api/avatar/providers`, the active bitHuman session route, and the disabled Anam 403 guard locally.

### Latest local bitHuman check (2026-12-22)

The page returned HTTP 200 and one server-side bitHuman token request returned HTTP 200 with a valid response shape. A later browser-triggered token request timed out, so the Kadek iframe, microphone, and voice conversation were not verified. No token or SID was recorded. The temporary dev server and browser QA session were stopped after the check.

## Local-only boundary

This project has no external database and has no deployment configuration. It is intended for local development and team review only.
