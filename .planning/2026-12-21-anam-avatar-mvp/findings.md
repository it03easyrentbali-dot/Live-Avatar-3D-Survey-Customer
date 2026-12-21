# Findings & Decisions

## Requirements
- Standalone Next.js App Router, TypeScript, Tailwind CSS, Bun, one local origin and no database/deployment.
- Official `@anam-ai/js-sdk` only; server API key never enters browser code. Missing server settings return friendly HTTP 400 JSON.
- Browser click starts a realistic avatar session and one-time spoken greeting; widget has status, transcript, mic mute, close, and cleanup.
- Editable Bali vehicle/delivery prices and rental SOP remain development placeholders until approved.
- Local checks requested: lint, `bunx tsc --noEmit`, build, GET `/` and missing-env POST smoke test; feature commit stays on `feat/anam-avatar-mvp`.

## Research Findings
- Installed SDK is `@anam-ai/js-sdk@4.31.0`. Declarations confirm `createClient`, `streamToVideoElement(videoId, userProvidedAudioStream?)`, `talk`, `stopStreaming`, `muteInputAudio`, `unmuteInputAudio`, `isStreaming`, and typed Anam events.
- `VIDEO_PLAY_STARTED` can trigger the one-time greeting after video playback. Transcript payload is `MessageStreamEvent` with `id`, `content`, `role`, `endOfSpeech`, and `interrupted`; user speech start/end events are available.
- Official token endpoint is `POST https://api.anam.ai/v1/auth/session-token`; its body uses `personaConfig.personaId`, optional `personaConfig.systemPrompt`, and returns `sessionToken`.
- Worktree began clean at `fca1eb797d8599aa50a0680eab6c6158ee8dcb33` and is now on `feat/anam-avatar-mvp` created from local `main`. The canonical checkout remains on `main`.
- Installed Next 16.5.3, React 19.3.1, TypeScript 7.1.2, Tailwind 4.3.5, ESLint 10.17.0 and lucide-react 1.94.0. Bun is 1.4.3. Package peer warnings were emitted for ESLint/TypeScript; verify required checks before deciding whether versions need adjustment.

## Technical Decisions
| Decision | Rationale |
|----------|-----------|
| Use same-origin token Route Handler and token-only browser response. | Satisfies the local one-port flow while keeping the API key server-side. |
| Keep `easyrent-knowledge.ts` as explicit placeholder source of truth. | Approved production rates and exact rental terms were not supplied. |

## Issues Encountered
| Issue | Resolution |
|-------|------------|
| Package registry DNS was blocked in sandbox; Bun also initially used a read-only temporary path. | Used task-specific `BUN_INSTALL=/tmp/anam-bun-install` and approved registry access. |

## Resources
- User task requirements; official installed SDK declarations and README; official Anam docs and Next.js docs retrieved via Context7.
- Runtime Anam WebRTC, greeting, mic and transcript acceptance requires private valid provider credentials and browser microphone access.
