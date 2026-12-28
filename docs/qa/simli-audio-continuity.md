> Pembaruan: user telah ACC kelancaran Eric. Pengujian berikutnya memakai shared Edge Ardi Indonesia; hasil Eric berikut adalah baseline historis, tidak boleh disamakan dengan acceptance Ardi. Lihat `docs/qa/edge-tts-research.md`.

# Simli audio continuity checkpoint — 2026-12-28

Scope: `feat/livekit-2-simli`, based on `6f44bb6`. Stop before MeshLite until the user approves listening quality. No production deployment.

## Findings and change boundaries

Installed Python Agents, Simli and ElevenLabs plugins: 1.9.7. LiveKit already resamples 24kHz TTS to the adapter's 16kHz. Original long-answer audio reached remote playback in full; a sample-rate mismatch alone is not a demonstrated cause. Original physical-device stutter was not consistently reproduced.

Adapter changes: native `pcm_16000` removes resampling; the browser accepts synchronized media only from the official `simli-avatar-agent` publisher. No unexpected publisher takeover was observed.

Turn-policy candidate: explicitly select VAD interruption detection (endpointing VAD alone did not select this in dev). Preserve 0.7s/2-word interruption thresholds and 0.6s endpoint delay. Disable false-interruption resume specifically because Simli's DataStreamAudioOutput cannot pause. This fixes a configuration/capability mismatch, without proving it caused the reported stutter. These bundled hardening changes were not isolated as separate causal experiments.

Shared core unchanged: `nova-3` multi, `gpt-6-luna`, `eleven_flash_v2_5`, existing Eric voice, `auto_mode=False`, `[120,160,250,290]` chunk schedule. UI layout/styles and `lk.chat` remain unchanged. No extra prebuffer/chunking change.

## Measured controlled cases

| Case | Source PCM | Remote playback | Browser transport | Verdict |
| --- | ---: | ---: | --- | --- |
| Original 24kHz, long Luna, muted synthetic mic | 76.421s | 76.400s, not interrupted | loss 0; jitter 2ms | Full delivery observed |
| Original, active synthetic mic | 73.990s | 74.020s, not interrupted | loss 0; jitter 2ms | Full delivery observed |
| Candidate fixed 33s desktop | 33.209s | 33.220s, not interrupted | loss 5 / received 1806; jitter 2ms | Full duration delivered; minor loss observed |
| Candidate fixed desktop | 64.450s | 64.480s, not interrupted | loss 0; jitter 1ms | Full delivery; exceeds fixed target |
| Candidate long Luna, mobile 390×844 | 71.183s | 71.320s, not interrupted | loss 0; jitter 2ms | Full delivery observed |
| Candidate UI-button interruption, active synthetic mic | interrupted at 12.320s | clear→remote interrupted 0.263s | loss 0; jitter 2ms | Explicit interruption observed |
| Candidate spoken synthetic barge-in | interrupted at 10.100s | Follow-up 20.720s, not interrupted | loss 0; jitter 1ms | STT recognized interruption and generated follow-up |

Fixed 33s sample: longest source silence 1.020s, browser 1.040s; audio supply completed in 0.807s, max adapter arrival gap 167.32ms. These pauses already exist in the generated speech and are not established transport starvation. Five packets lost is a real network observation; it does not establish audible quality.

For spoken barge-in: VAD user-speaking event → clear-buffer 1.100s; clear-buffer → remote playback interrupted event 0.256s. Neither measures physical acoustic onset/output latency. Long mobile source's longest internal silence was 0.860s, versus 0.840s in the browser answer; the 2.3s inter-turn pause is not an audio dropout. Browser WAV includes greetings and waits.

Waveform correlation is a heuristic diagnostic only: ambiguous/false distant matches must not be interpreted as gaps. Browser reloads, premature harness exits and the worker-restart button run are invalidated. Full subjective quality, physical speaker/microphone echo, natural human barge-in and exact cause of the user symptom remain **NOT VERIFIED**.

## Reproduce bounded diagnostics

Use existing installed `agent-browser` and the project's Python venv (includes numpy); do not install browser plugins. Keep all diagnostic listeners on loopback. Synthetic microphone permission/input does not establish real-device acceptance. Each case consumes provider quota; do not loop unattended.

Start these in separate terminals from the repository root:

```sh
npm run dev:web
agent/.venv/bin/python scripts/qa/audio-receiver.py
SIMLI_QA_VARIANT=native16-vad agent/.venv/bin/python agent/qa_audio_worker.py dev --no-reload
```

Run one bounded case at a time:

```sh
agent/.venv/bin/python scripts/qa/run-audio-case.py candidate-fixed-short
agent/.venv/bin/python scripts/qa/run-audio-case.py candidate-luna-mobile --mobile
agent/.venv/bin/python scripts/qa/run-audio-case.py candidate-button-barge --active-mic --barge
agent/.venv/bin/python scripts/qa/run-audio-case.py candidate-spoken-barge --active-mic --spoken-barge
agent/.venv/bin/python scripts/qa/analyze-audio.py candidate-luna-mobile
```

Spoken mode requires a local mono WAV `artifacts/recordings/simli-audio/user-interrupt.wav` containing a spoken question. It replaces the synthetic microphone publication; it does not play customer audio as assistant audio. The QA worker uses separate dispatch `easyrent-simli-audio-qa` and wraps the real entrypoint. Production runner never loads these probes. The receiver issues ephemeral tokens only in memory to the QA browser. Do not capture response bodies, SDK raw logs, token payloads or HARs in reports.

Outputs: ignored `artifacts/recordings/simli-audio/` (upstream PCM, browser WAV, aggregate timing, screenshots). Do not stage them. Worker event logs are for synthetic QA conversations only, not customer data. Stop the three diagnostic processes and close the named `simli-audio-step1` browser after testing, including failures. Do not run build alongside dev on the same `.next` output.

## Human listening checkpoint

Start normal `npm run dev`. Open <http://localhost:3000>, start avatar, mute the mic and click an Avanza question; listen through a long answer. Repeat with headphones and mic enabled, then interrupt intentionally. Report whether the recording or live output stutters, the approximate timestamp, headset/speaker choice and browser. Do not mark the original bug resolved until this acceptance passes.

Local cross-branch journal (ignored): `artifacts/jurnal_progres_evaluasi.md`; source/QA helpers and this runbook are committed, recordings stay local.
