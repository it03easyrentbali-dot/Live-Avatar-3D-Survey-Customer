# Easy Rent Bali worker — bitHuman Cloud4/4

Official Python plugin1.9.7/runtime2.12.12, Cloud agent code, Expression2. No `.imx` file is needed. Shared Deepgram nova-3 multi → sub2api gpt-6-luna → Edge Ardi PCM16k is inherited unchanged from final Simli.

```sh
npm run agent:setup
agent/.venv/bin/python agent/agent.py --check
npm run dev
```

Setup uses `uv sync --locked --python 3.12`. Fill only the ignored local template: BITHUMAN_API_SECRET (or BITHUMAN_API_KEY) and BITHUMAN_AGENT_CODE, plus the existing LiveKit/STT/LLM credentials. Envsync preserves legacy keys/comments and updates in place. No key values are printed.

**Security:** the plugin's Cloud credential appears in participant attributes, so the worker mints a scoped runtime token bound to one agent/room/server. It never passes the master secret to the plugin. Runtime tokens and SID values must not enter docs/logs/commits. No raw upstream error bodies are displayed.

**Current external gate:** runtime mint200, Cloud start403 PLAN_REQUIRED. Vendor requires Creator plan for API/SDK. `--check` proves config/pickling only. Actual avatar/audio/duplex remain NOT TESTED. No upgrade is performed automatically. See `docs/qa/bithuman-livekit.md`.

The official current API host is pinned because the SDK's older default auth host returned522. `audio_output=False` avoids duplicate playback; worker cleanup removes its avatar participant before closing. User listening acceptance and provider billing termination are unverified while the plan gate remains.
