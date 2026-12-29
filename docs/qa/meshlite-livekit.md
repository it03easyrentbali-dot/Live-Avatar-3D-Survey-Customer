# MeshLite3/4 — integration and acceptance

Base: Simli Ardi final4594315. Scope: localhost only, no production/database. User ACCs earlier Eric continuity; new Ardi voice acceptance is separate.

## Architecture and verified contracts

Python official `livekit-plugins-meshlite==0.4.0` creates sessions at the vendor with the secret key, server-configured publishable key/origin/avatar. It hands a short token only to the visitor through `meshlite.session_token` RPC. `/api/livekit/token` only signs the LiveKit room authorization and returns public avatar metadata/publishable key. No provider secret goes to the browser.

There is no npm MeshLite SDK. The page loads the official pinned CDN1.11.85; mount/attachLiveKit/unmount/events were inspected against its actual source. Older1.11.74 embed HTML currently loads1.11.85 dependencies, so the current client pins1.11.85. The SDK attaches before room.connect, owns avatar audio, and handles clear-buffer/playback acknowledgements. No additional remote audio track is attached (avoids duplicate playback). No speech-only fallback is counted as avatar success.

Shared source `agent/edge_tts_adapter.py` is byte-identical to final Simli: Ardi, rate0, pitch0, mono16k, bounded ordered prefetch. MeshLite accepts sample_rate16000; its web SDK handles native playback conversion. Shared VAD policy is inherited; auto-resume disabled because data-stream output cannot pause. See Edge research notes for latency and early-close failures.

## Isolation and locked UI

Simli Python plugin, npm simli-client, active/legacy Simli renderer/routes/helpers and Simli-specific QA files are removed on this branch. Historical catalog/environment names remain for benchmark evidence. The home page imports/renders only the MeshLite LiveKit widget; unused legacy launch paths are removed without deleting other historical provider source/config. Other candidates receive branch-mismatch409 at unified token route. Legacy Simli session route returns403 without a vendor call. Preserved local backup folder Live_3D_Survey_Customer is excluded from this root application's typecheck, already excluded by ESLint; no contents were altered.

Desktop1440×900/mobile390×844 share the accepted layout, color, typography, stage/control proportions and lk.chat templates. Only avatar media host/transport and provider/pipeline labels change. Room connectivity alone no longer sets LIVE: SDK readiness is required. Playback events keep Speaking active even when transcript text finishes early. Close, pagehide and unmount abort pending token work, detach SDK playback, unmount the iframe and disconnect room/microphone.

## Actual result: BLOCKED

- PASS: local homepage/status/token HTTP200; provider configured; official worker joined. Public token response contains no provider secret.
- FAIL/BLOCKED: iframe embed1.11.85 returned HTTP403/ERR_BLOCKED_BY_RESPONSE; no bridge/token-request was observed from the frame. A direct official token RPC diagnostic reached the agent: provider response HTTP401 KEY_INVALID. Browser RPC timed out1502; safe server error code establishes the authentication rejection. Key format/aliases were checked without printing values; a valid prefix does not prove a valid key. Do not infer billing/origin/WAF causes beyond the observed statuses.
- NOT TESTED: actual face rendering, greeting playback, long answer, lip-sync, English/ID voice quality, natural microphone/barge-in, FPS/latency, successful-session billing cleanup. No fake avatar or stock image is used.
- Screenshots are actual READY/setup views at the requested desktop/mobile viewport, not LIVE-face evidence; do not use them as a successful avatar demo in the final PDF.

## Clear the external gate

In the ignored credential template, replace MESHLITE_API_KEY/MESHLITE_SECRET_KEY and MESHLITE_PUBLISHABLE_KEY with a matching active keypair from the same workspace/environment. Ensure the avatar belongs there and http://localhost:3000 is allowed for embed. Do not send keys in chat. Run `node scripts/sync-local-env.mjs` (in-place, comments/old keys preserved, zero duplicates), restart `npm run dev`, then open the exact origin. No new sessions should be retried until credentials change.

After that: desktop1440×900 then true mobile390×844, start greeting, mute and click all3 templates, listen to a long reply, unmute and intentionally interrupt, inspect transcript and drawer, end and verify iframe/room/mic cleanup. Capture LIVE screenshots to replace setup evidence only after genuine success; record metrics/source in the ignored single journal.

## Verification commands

```sh
uv sync --project agent --locked
agent/.venv/bin/python agent/agent.py --check
agent/.venv/bin/python agent/test_edge_tts_adapter.py
bun test scripts/qa/meshlite-session.test.ts
npm run lint
npm run typecheck
npm run build
```

Official sources: https://github.com/meshlite-avatar/livekit-plugins-meshlite ; https://meshlite.io/docs#livekit ; https://console.meshlite.io/sdk/1.11.85/meshlite.js . Installed Python source and fetched SDK source were checked directly, not inferred from older docs.

Local UI measurements: desktop1440×900, panel1180×840, stage674.17×623; mobile390×844, panel844px tall, stage63%, four controls85.5×56px, no horizontal overflow. Captured setup screenshots were visually inspected. Six offline Edge lifecycle tests and five Bun session/guard/RPC tests pass; lint/typecheck pass. Live rendering remains blocked regardless of these local checks.

Mobile drawer opened at557.39px tall without horizontal overflow, closed via its own control, then the panel close removed the panel and left0 iframe. These are setup/error-path cleanup checks; they do not certify vendor billing termination after a successful avatar session.

Final local checks: lint, typecheck, production build, agent readiness/pickling, six Python Edge tests and five Bun API/RPC tests PASS. Temporary QA browser/processes were closed before build. Credential template comparison showed no updated MeshLite keypair yet; no further vendor retries were made. The remaining gate is external authentication/rendering, not a build failure.

## Credential retry — 2026-12-28 16:35 +08

At the user's request, the full credential template was read and synced again: all MeshLite settings matched the environment, comments/legacy keys were preserved and both env files had zero duplicates. No whitespace, placeholder masking or invalid characters were detected in key values. The configured API base matches the official control plane. The official Python plugin retried session creation and received HTTP401 KEY_INVALID (0.788s). A separate Node request used the documented Bearer/publishableKey/origin/avatar/LiveKit contract directly from the template, avoiding env/worker caching; it also received HTTP401 KEY_INVALID (0.931s). Neither returned a session token. The normal server/worker were restarted after sync. No additional browser/avatar session was attempted because the vendor authentication gate still failed. The key's presence is confirmed; its acceptance by MeshLite is not.

## Newly generated secret retry — 2026-12-29

The user revoked the previous secret, created a replacement and saved it in the local credential template. Sync detected actual changes to MESHLITE_API_KEY and MESHLITE_SECRET_KEY; the publishable key was retained. Comments/legacy variables remained intact and both env files had zero duplicates. Both secret aliases matched; the three keys had Test prefixes, no whitespace/masking, and valid key-character formatting.

The official Python plugin returned HTTP401 KEY_INVALID in0.693s. An independent Node request using the current official documented contract directly from the updated template also returned HTTP401 KEY_INVALID in0.356s. Neither response issued a session token. Thus a newly generated secret alone did not clear the gate; do not keep asking the user to regenerate secrets repeatedly or claim the user omitted credentials. No further browser/live-avatar sessions were attempted. The exact cause inside MeshLite remains unconfirmed; origin, avatar, subscription and environment causes must not be asserted from this response alone.

Next diagnostic: compare the current Console's LiveKit-agent instructions with the public endpoint/header contract, or ask MeshLite Support to check why a new active Test server secret is rejected. No account, key, token, SID, auth header or raw response body should be included in a support message. Suggested summary: “A newly generated Test server secret, with a Test publishable key in the same workspace, returns401 KEY_INVALID at POST /api/v1/client-sessions using Authorization: Bearer and the documented payload. Reproduced with official Python plugin0.4.0 and Node directly, origin http://localhost:3000. Please verify Test API-key validation and workspace API entitlement.” This message has not been sent by the agent.

## Benchmark disposition — user decision, 2026-12-29

The user accepts recording candidate3 as BLOCKED and continuing to bitHuman4 rather than repeating authentication attempts. Local implementation checks passed and the vendor refused the documented request, including after secret rotation. This does not certify untested live render/audio behavior or conclusively assign the internal fault. Existing branch/evidence is retained for future vendor resolution.
