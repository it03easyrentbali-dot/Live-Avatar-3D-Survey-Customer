# Easy Rent Bali — LiveKit Agent Worker (Branch 2/4: Simli)

> Update riset 2026-12-28: kelancaran Simli dengan Eric sudah **ACC user**. TTS sekarang memakai shared `edge-tts` / `id-ID-ArdiNeural`, PCM mono16k; STT nova-3 multi dan LLM gpt-6-luna tetap. Catatan lama ElevenLabs di bawah adalah historis. Edge memerlukan jaringan ke layanan Microsoft, tidak memakai API key, dan tidak menjanjikan unlimited/SLA. Go-Live: evaluasi Azure AI Speech resmi Ardi atau ElevenLabs Starter dengan voice native ID.


Worker Python ini menghubungkan pipeline suara LiveKit Agents seragam (Silero VAD + Deepgram `nova-3` multi + Shared LLM `gpt-6-luna` + ElevenLabs `eleven_flash_v2_5` male `Eric`) dengan plugin resmi **`livekit-plugins-simli`**.

## Setup Cepat (Satu Kali)

```bash
npm run agent:setup
```

Atau manual dengan `uv`:

```bash
cd agent
uv sync --locked --python 3.12
```

## Menjalankan Bersama Frontend (1 Perintah)

Dari root repo:

```bash
npm run dev
```

Perintah `npm run dev` (dan `bun run dev`) otomatis:
1. Menyinkronkan kredensial terisi dari `template_kredensial_lokal_jangan_di_commit.md` ke `.env.local` (in-place, 0 duplikat) dan `agent/.env` tanpa mencetak secret.
2. Mengunci fallback default provider branch ini ke `simli` (`agent_name="easyrent-simli"`).
3. Menyalakan frontend Next.js + worker LiveKit Agent secara bersamaan.

## Verifikasi Environment (Tanpa Koneksi LiveKit)

```bash
agent/.venv/bin/python agent/agent.py --check
```
