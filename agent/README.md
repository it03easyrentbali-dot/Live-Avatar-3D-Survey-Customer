# MeshLite LiveKit worker — kandidat3/4

Branch `feat/livekit-3-meshlite`, based on final Simli `4594315`.

Pipeline: Silero VAD → Deepgram nova-3 multi → shared sub2api gpt-6-luna → shared Edge Ardi (PCM16k) → official MeshLite plugin0.4.0. Browser SDK1.11.85 uses LiveKit data-stream audio, not a remote audio/video participant. Secret key stays in this Python worker; visitor receives a single-use session token over point-to-point RPC. Public origin is configured server-side.

```sh
npm run agent:setup
agent/.venv/bin/python agent/agent.py --check
npm run dev
```

Setup uses `uv sync --locked --python 3.12`; it reuses agent/.venv. `--check` only checks configuration/pickling, not vendor authentication. Use the exact configured origin <http://localhost:3000>.

Credentials: `MESHLITE_API_KEY` (alias `MESHLITE_SECRET_KEY`), `MESHLITE_PUBLISHABLE_KEY`, `MESHLITE_PUBLIC_ORIGIN`, `MESHLITE_AVATAR_ID` (alias `MESHLITE_AVATAR`). Fill the ignored local template and run `node scripts/sync-local-env.mjs`. Never paste keys into chat or commit them. Legacy benchmark keys/comments remain untouched.

Current external blocker: the real provider session call returned HTTP401 KEY_INVALID; iframe embed HTTP403. Config readiness and a LiveKit token HTTP200 are not live-avatar acceptance. Replace the secret/public keypair from the same workspace/environment; verify allowed localhost origin and avatar ownership. No successful MeshLite face/audio/duplex claim yet.

Shared TTS limitations: research endpoint without API key/SLA; cold/long synthesis may be slow. Native-ID speech/English pronunciation needs user listening. See `docs/qa/edge-tts-research.md` and `docs/qa/meshlite-livekit.md`.
