# Easy Rent Bali AI Avatar MVP

Standalone local demo of a realistic, full-duplex Easy Rent Bali voice assistant using the official `@anam-ai/js-sdk`.

## Architecture

- Next.js App Router serves the customer simulation and the session-token Route Handler on the same local origin.
- Development and production builds use Next.js Webpack mode because Turbopack's worker port is blocked in the current host sandbox.
- The browser requests microphone permission from the customer click, obtains a short-lived Anam session token from `/api/anam/session-token`, and starts the WebRTC stream through the Anam SDK.
- `ANAM_API_KEY` is read only by the server Route Handler. It is never returned to the browser; only Anam's ephemeral session token is returned.
- The server builds the assistant system prompt from the local rental knowledge module. All displayed prices and example policies are development placeholders.

## Project structure

```text
src/
  app/
    api/anam/session-token/route.ts  Server-side token exchange
    globals.css                     Responsive customer and avatar UI
    layout.tsx                      Document metadata and root styles
    page.tsx                         Easy Rent Bali customer simulation
  components/avatar/
    EasyRentAvatarWidget.tsx         Anam WebRTC, transcript, controls, cleanup
  data/
    easyrent-knowledge.ts            Editable development prices and rental SOP
  lib/
    anam-prompt.ts                   Indonesian-first prompt with English switching
```

## Local setup

1. Install Bun 1.4 or later.
2. Copy `.env.example` to `.env.local`.
3. Set the values from your Anam account:

   ```env
   ANAM_API_KEY=your_server_side_api_key
   ANAM_PERSONA_ID=your_published_persona_id
   ```

4. Install dependencies and start the local app:

   ```bash
   bun install
   bun run dev
   ```

5. Open <http://localhost:3000> and select **Bicara dengan Asisten Easy Rent**. Grant microphone permission when the browser asks.

If credentials are missing, the session-token endpoint returns a friendly HTTP 400 JSON response. Restart `bun run dev` after changing `.env.local`.

## Rental knowledge

Edit `src/data/easyrent-knowledge.ts` to update vehicle classes, placeholder daily rates, delivery examples, document notes, and the rental process. Replace every development value with approved company information before any customer-facing use. The assistant prompt is assembled in `src/lib/anam-prompt.ts`; it instructs the persona not to invent unsupported prices or terms.

## Review checklist

- [ ] `.env.local` contains a valid API key and published persona ID and is not staged.
- [ ] The page works at desktop and tablet widths; the floating assistant opens the same widget as the main CTA.
- [ ] Microphone permission prompt begins from the customer's click; denial is explained and can be retried.
- [ ] A valid Anam session displays the realistic avatar, speaks the one-time greeting, supports full-duplex conversation, and updates the live transcript.
- [ ] Mute/unmute, close, Escape, page unload, and component unmount release the session and microphone tracks.
- [ ] Confirm every development placeholder in `src/data/easyrent-knowledge.ts` with Easy Rent before presenting rates as real.
- [ ] Run `bun run lint`, `bunx tsc --noEmit`, and `bun run build`.
- [ ] Smoke-test `/` and POST `/api/anam/session-token` locally without `.env.local`.

## Local-only boundary

This project has no external database and has no deployment configuration. It is intended for local development and team review only.
