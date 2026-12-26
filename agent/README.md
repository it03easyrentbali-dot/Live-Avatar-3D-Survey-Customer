# Easy Rent Bali — LiveKit Agent Worker (Branch 1/4: SpatialReal)

Worker Python ini menghubungkan pipeline suara LiveKit Agents (Silero VAD + STT + LLM + TTS) dengan plugin resmi **`livekit-plugins-spatialreal-ai`**.

## Setup Cepat (Satu Kali)

```bash
npm run agent:setup
```

Atau manual dengan `uv`:

```bash
cd agent
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r pyproject.toml
```

## Menjalankan Bersama Frontend (1 Perintah)

Dari root repo:

```bash
npm run dev
```

Perintah `npm run dev` (dan `bun run dev`) otomatis:
1. Menyinkronkan kredensial terisi dari `template_kredensial_lokal_jangan_di_commit.md` ke `.env.local` dan `agent/.env` tanpa mencetak secret.
2. Mengunci fallback default provider branch ini ke `spatialreal`.
3. Menyalakan frontend Next.js + worker LiveKit Agent secara bersamaan.

## Verifikasi Environment (Tanpa Koneksi LiveKit)

```bash
agent/.venv/bin/python agent/agent.py --check
```
