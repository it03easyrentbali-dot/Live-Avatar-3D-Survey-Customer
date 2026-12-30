# Candidate4/4 — bitHuman Cloud (Kadek / Expression2)

Scope: localhost sandbox only. Branch `feat/livekit-4-bithuman` starts from final MeshLite foundation `5fb2af1`; MeshLite stays externally blocked (401 KEY_INVALID), with historical code/evidence on its own branch. No production/database changes, package purchase, provider account edit or support message was made.

## Verified Cloud integration and security

Installed official `livekit-plugins-bithuman==1.9.7`, runtime `bithuman==2.12.12`; signatures and installed source were read before integration. `AvatarSession(avatar_id=<agent code>, model="expression-2", api_secret=<scoped token>)` selects Cloud. **No `.imx` or BITHUMAN_MODEL_PATH is needed.** The model is explicitly pinned; no fallback to another generation/agent is silently selected.

The official plugin writes its `api_secret` argument to avatar participant attributes. Therefore the account master secret is **never** passed to it. `agent/bithuman_cloud.py` mints a one-hour `livekit-cloud` runtime token via `POST https://api.bithuman.ai/v1/runtime-tokens/mint`, using the master secret only in the server request header. The request binds agent code, room name and LiveKit URL. The live response field was verified as `scoped_token`. Only this scoped value reaches the plugin/room; the browser's token route returns guest LiveKit authorization, not the bitHuman master secret or minted runtime token.

Installed SDK defaults to `https://auth.api.bithuman.ai/v1/runtime-tokens/request`, which returned522 during QA. Current official Cloud documentation uses `https://api.bithuman.ai/v1/runtime-tokens/request`; the adapter pins this documented endpoint and keeps the official payload/header contract. No unofficial endpoint or authentication bypass is used.

STT Deepgram `nova-3` multi, company `gpt-6-luna`, shared Edge `id-ID-ArdiNeural`, rate/pitch and PCM16k remain identical to final Simli. `agent/edge_tts_adapter.py` is byte-identical to `4594315`. The previous Ardi long-answer initial latency42.979s is a TTS baseline, **not a bitHuman measurement**. The shared explicit VAD policy and `lk.chat` templates are inherited. `audio_output=False` prevents duplicate worker audio: the Cloud avatar alone publishes synchronized audio/video. The client attaches media only from `bithuman-avatar-agent`.

On close/pagehide/unmount, the browser detaches media, stops mic and disconnects room. Worker shutdown removes this job's fixed avatar participant via LiveKit RoomService, then closes the plugin; the plugin alone has no Cloud stop API. A75s client deadline and60s server startup deadline bound failed starts. Successful-session provider billing termination cannot be claimed until render acceptance is possible.

## Actual QA disposition — BLOCKED by plan

- **PASS authentication only:** official runtime-token mint HTTP200, `scoped_token` present,1.187s in the first measured probe. No token value was logged or saved.
- **BLOCKED Cloud render:** current official Cloud endpoint returned HTTP403, JSON `error.code=PLAN_REQUIRED`. Vendor message states that API/SDK access starts at the **Creator** plan. No price is inferred, no upgrade purchased. Runtime runner logs redact configured secret values, JWTs and session identifiers; upstream SDK bodies are suppressed by the Cloud adapter. This differs from MeshLite invalid-key failure: bitHuman accepted authentication but refused Cloud API/SDK use on the account's current plan.
- A controlled diagnostic signed its own ephemeral avatar join authorization, verified this response, and deleted its own test room in `finally`. No face, frame, greeting or avatar audio was produced. Earlier default-host522, transient mint/network failures and browser restarts are not successful QA evidence.
- **PASS local setup:** homepage/status/token HTTP200, configured Cloud credentials/agent code and dispatch. Credential readiness is not a vendor capability check.
- **NOT TESTED:** actual Expression2 appearance/render FPS, lip-sync, first-frame time, greeting playback, Indonesian/English quality, long-answer continuity, physical microphone/duplex/barge-in, successful-session billing cleanup. No synthesized avatar screenshot or invented metrics.
- Desktop/mobile screenshots are real setup views at1440×900 and390×844; they must not be represented as LIVE avatar evidence in the final matrix/PDF.

## Local setup and next gate

Put credentials only in ignored `template_kredensial_lokal_jangan_di_commit.md`: `BITHUMAN_API_SECRET` (alias `BITHUMAN_API_KEY`) and `BITHUMAN_AGENT_CODE`. Keep existing `BITHUMAN_MODEL_PATH` empty for Cloud. Legacy benchmark variables and comments remain preserved by `scripts/sync-local-env.mjs` with zero duplicates.

```sh
npm run agent:setup
npm run dev
```

Open <http://localhost:3000>. The current plan gate will prevent a live avatar. Do not repeatedly retry or rotate accepted keys. Only after the account has suitable API/SDK access authorized by the user, rerun desktop/mobile tests: automatic greeting, all3 mandatory templates, long answer with mic muted, mic enabled and intentional voice/UI interruption, transcript drawer, and room/media cleanup. Use the same shared pipeline; save genuine LIVE screenshots and local recordings only then. Another purchase is not implicitly authorized by this benchmark.

## Checks

```sh
agent/.venv/bin/python agent/agent.py --check
agent/.venv/bin/python agent/test_bithuman_cloud.py
agent/.venv/bin/python agent/test_edge_tts_adapter.py
bun test scripts/qa/bithuman-session.test.ts
npm run lint
npm run typecheck
npm run build
```

Focused tests cover room/server-bound runtime minting, no master-secret fallback into the actual plugin, explicit Expression2 selection, safe plan error/cancellation and failed-start close, origin guard, provider isolation and synchronized publisher selection. Local checks do not certify the blocked live pipeline.

References inspected29Dec2026: https://docs.bithuman.ai/platforms/livekit/cloud-avatar ; https://docs.bithuman.ai/api/authentication ; https://github.com/livekit/agents/tree/main/livekit-plugins/livekit-plugins-bithuman . Reverify plan eligibility/pricing before procurement. Final weighted matrix must retain blocked/not-tested states rather than award invented render/voice scores.

The historical `/api/avatar/session` route delegates to the guarded LiveKit route on this branch, so it cannot accidentally start the older managed bitHuman iframe/voice pipeline. Legacy provider source/config remains available in history.

Local UI verification: desktop1440×900, panel1180×840/stage674.17×623; mobile390×844, panel844px tall/stage63%, four controls85.5×56px, drawer557.39px. No horizontal overflow. Drawer/panel close removed panel and all media elements; named QA browser closed. Both actual setup screenshots were visually inspected. Eleven Python tests (5Cloud+6Edge) and five Bun tests, lint/typecheck/readiness pass. These observations do not establish face fit or successful vendor session termination.

Final verification: production build, lint, TypeScript and agent readiness/pickling PASS (0errors). No production deployment. Earlier room-participant readbacks were ambiguous (absent/unavailable); do not claim those alone prove Cloud billing stopped. The final cleanup readback is recorded in the local journal, and paid successful-session billing remains unverified.

## Follow-up: token-service timeout (29 Dec 2026)

The user reported `runtime authorization unavailable (TimeoutError)`. Safe inspection of the local dev log found ten occurrences at the runtime-token mint stage. That request has a 20-second deadline; a timeout does not identify whether the root cause is the network or the upstream service, nor does it prove an invalid credential or plan refusal. No additional vendor session attempts were made for this follow-up.

The adapter now reports `BITHUMAN_AUTH_TIMEOUT` in Indonesian when token authorization times out, explicitly saying that the avatar has not started. A timeout after minting, during avatar startup, reports `BITHUMAN_AVATAR_TIMEOUT` and closes the plugin. Cancellation, scoped-token-only credentials, bounded requests and no automatic retries remain unchanged. The UI shows “Belum terhubung” and “Audio belum aktif” in ERROR instead of readiness labels; layout and shared voice pipeline are unchanged.

The historical HTTP403 `PLAN_REQUIRED` remains a separate confirmed Cloud eligibility blocker. These message/cleanup regressions use a mocked HTTP/SDK boundary; they do **not** certify provider availability, live rendering or voice acceptance. Account purchase/upgrade is not authorized.

Follow-up verification: lint, TypeScript, production build and agent readiness PASS; 13 Python tests (7Cloud + 6Edge) and 5Bun tests PASS. Browser **simulated error** QA at actual1440×900 and390×844 confirms ERROR, correct inactive labels and zero horizontal overflow. Close removes panel and all media elements. No vendor session was started. The owned browser sessions were closed. The local dev server was restarted for setup review.

## Reopened investigation from final PDF

See [the provider access addendum](provider-access-reinvestigation.md). Fresh unchanged-key tests found responsive and stalled routes among official DNS addresses. The Cloud adapter now selects a responsive route through bounded read-only validation, reuses that connection for mint and the real SDK, and closes unused connections. No API hostname/credential/pipeline change. The measured SDK retest reached mint200 in1045ms and then Cloud403 `PLAN_REQUIRED`; the account endpoint confirmed an active Free account. This is a transport improvement, **not** live-avatar acceptance or an entitlement workaround. The final PDF remains owned by Antigravity and was preserved.

## Actual retest — 30 December2026

The user requested another test of the existing candidate and credentials. Sync preserved all provider values/comments and zero duplicates. Official validate returned200 `valid:true` in7197ms; account `/v1/me` returned200, `active` / `free`, in933ms. The real installed SDK, with the existing routed transport, selected a route in1199ms, reached mint200 by2058ms from start, then receivedCloud403 `PLAN_REQUIRED`. Total diagnostic time8244ms includes cleanup; exact diagnostic-room readback0remaining. No face/audio was produced.

A separate actual browser start against the normal local worker also reached `PLAN_REQUIRED`, `ERROR` and inactive audio, with no `BITHUMAN_AUTH_TIMEOUT` and no avatar frame. QA used a synthetic microphone, so no physical voice/duplex claim is made. The previous transport fix remains in place; no new code defect was demonstrated by this retest. The remaining refusal is account API/SDK entitlement on Free. No new key, provider substitution, purchase, or authorization bypass was attempted.

For the next PDF revision, the root Markdown now incorporates the latest MeshLite outcome from `docs/qa/meshlite-comparison-disposition.md`: authenticationPASS after registeredTestpublishable, renderBLOCKED, quotaunconfirmed. Do not present its old401 as the current failure, or transfer bitHuman's confirmed plan gate to MeshLite. Antigravity's PDF/HTML snapshot is retained until its separate export/audit.
