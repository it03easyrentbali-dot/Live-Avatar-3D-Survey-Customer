# Rencana Evaluasi Final — 4 Kandidat Live 3D Avatar (Berbasis LiveKit)

- **Project:** Easy Rent Bali — Evaluate Live Avatar 3D Survey Customer
- **Repository:** `github.com/it03easyrentbali-dot/Live-Avatar-3D-Survey-Customer`
- **Assignee:** Zacky (`@IT03 ERB`)
- **Deadline:** Selasa, 29 Desember 2026 (**Urgent**)
- **Eksekutor AI:** **Antigravity** (langsung di root folder project lokal)
- **Target Lingkungan:** Local machine terlebih dahulu (*first try local machine, no Zeabur yet*)

---

## 1. Daftar 4 Kandidat Evaluasi Final (Instruksi Head of IT)

Seluruh kandidat wajib diintegrasikan dan dibandingkan menggunakan arsitektur **LiveKit** sesuai tautan resmi berikut:

1. **SpatialReal**
   - Website: `https://spatialreal.ai`
   - Docs: `https://docs.spatialreal.ai`
   - LiveKit Guide: `https://docs.spatialreal.ai/avatar-integration/livekit/overview`
   - LiveKit Python Plugin: `https://docs.livekit.io/reference/python/livekit/plugins/spatialreal_ai`
   - GitHub: `https://github.com/SpatialReal-ai`
2. **Simli**
   - Website: `https://simli.com`
   - LiveKit Guide: `https://docs.livekit.io/agents/models/avatar/plugins/simli`
   - Simli LiveKit Quickstart: `https://docs.simli.com/api-reference/livekit`
3. **MeshLite**
   - Website: `https://meshlite.io`
   - GitHub (LiveKit & Pipecat Plugins): `https://github.com/meshlite-avatar`
4. **LiveKit + bitHuman**
   - Website: `https://bithuman.ai`
   - Docs: `https://docs.bithuman.ai`
   - LiveKit Guide: `https://docs.livekit.io/agents/models/avatar/plugins/bithuman`
   - LiveKit Virtual Avatars Overview: `https://docs.livekit.io/agents/models/avatar`
   - Source / SDKs (GitLab): `https://gitlab.com/bithuman` *(GitHub org archived)*

---

## 2. Aturan Keamanan Kredensial, Strategi Branch & `.gitignore` (WAJIB DIJALANKAN PERTAMA)

1. **Tambahkan ke `.gitignore` sebelum `git add` / `git commit` apa pun:**
   Pastikan baris berikut ada di `.gitignore` root project:
   ```gitignore
   template_kredensial_lokal_jangan_di_commit.md
   local_secrets_livekit_avatar.md
   .env
   .env.local
   agent/.env
   agent/.env.local
   agent/.venv/
   artifacts/recordings/*.mp4
   artifacts/recordings/*.webm
   recordings/
   ```
2. **Sumber Kredensial Lokal Resmi (`template_kredensial_lokal_jangan_di_commit.md`):**
   - Sumber kredensial lokal standar repo ini adalah **`template_kredensial_lokal_jangan_di_commit.md`** (terdaftar di `.gitignore`, dilarang keras di-commit/stage/cetak ke log/chat/kode/PDF).
   - **Antigravity wajib membaca `template_kredensial_lokal_jangan_di_commit.md`** secara diam-diam lalu menyinkronkan seluruh variabel yang sudah terisi ke **`.env.local`** (frontend/Next.js) dan **`agent/.env`** (worker LiveKit Agents Python).
   - **DILARANG** menghapus baris konfigurasi lama (Anam/Protoface/dll.) yang sudah di-comment (`#`) di `.env.local`.
   - **DILARANG** mencetak (*echo/print/log*) isi API key atau secret ke terminal, chat, kode, maupun laporan PDF.
   - Jika ada kredensial yang masih kosong, sistem tetap berjalan rapi dengan state **`PROVIDER_UNCONFIGURED`** dan hanya menampilkan nama variabel yang belum diisi (tanpa nilai).
3. **Strategi Branch Terpisah per Kandidat (Standar Resmi Repo — Plug-and-Play `npm run dev`):**
   - Setiap kandidat **WAJIB** dikerjakan di **branch terpisah** yang dibuat langsung dari `origin/main` terbaru (`git fetch origin && git checkout -b <nama-branch> origin/main`; jangan jalankan `git checkout main` di worktree jika `main` sedang ter-checkout di clone utama):
     1. `feat/livekit-1-spatialreal` — Default provider aktif: **SpatialReal**
     2. `feat/livekit-2-simli` — Default provider aktif: **Simli (LiveKit)**
     3. `feat/livekit-3-meshlite` — Default provider aktif: **MeshLite**
     4. `feat/livekit-4-bithuman` — Default provider aktif: **LiveKit + bitHuman**
   - Setiap branch mengunci fallback default provider ke kandidat branch tersebut sehingga Head of IT cukup menjalankan `git checkout <branch>` lalu `npm run dev` (juga kompatibel dengan `bun run dev`) tanpa perlu mengubah `ACTIVE_LIVEKIT_PROVIDER` di `.env.local`.
   - Satu perintah `npm run dev` langsung menyalakan frontend Next.js **sekaligus** worker LiveKit Agent dengan banner status provider aktif dan URL localhost yang siap dibuka untuk uji suara + *video record*.
4. **Strict Guard:** Hanya **1 provider LiveKit** yang aktif pada satu waktu (`ACTIVE_LIVEKIT_PROVIDER`, dengan fallback terkunci per branch) agar kuota kredit gratis tidak bocor.

---

## 3. Setup Lingkungan & Instalasi Skill/Tooling di Antigravity

Karena pengerjaan dilakukan penuh di **Antigravity**, agent wajib mengecek dan memasang *skills*, *CLI*, serta *dependencies* yang dibutuhkan untuk menyelesaikan seluruh requirement Notion secara end-to-end:

1. **Verifikasi Git & Branch:**
   - Cek `git remote -v` untuk memastikan repo terhubung ke `it03easyrentbali-dot/Live-Avatar-3D-Survey-Customer`.
   - Buat branch baru untuk tiap kandidat langsung dari `origin/main` (`git fetch origin && git checkout -b feat/livekit-1-spatialreal origin/main`, dst. hingga `feat/livekit-4-bithuman`) tanpa merusak kode benchmark sebelumnya.
2. **Instalasi Skill / Plugin / Tooling yang Diperlukan:**
   - **Frontend / Web (Bun + Next.js):** Pasang/verifikasi `livekit-client`, `@livekit/components-react`, dan `livekit-server-sdk` (untuk generate room token di server-side).
   - **LiveKit Agent Worker (Python via `uv` atau `venv`):**
     - Pasang `livekit-agents` serta plugin resmi masing-masing kandidat (`livekit-plugins-spatialreal`, `livekit-plugins-simli`, `livekit-plugins-bithuman`, dan plugin/SDK `meshlite` dari `github.com/meshlite-avatar` sesuai hasil inspeksi repo resminya).
     - Pasang plugin STT/LLM/TTS standar LiveKit (misal `livekit-plugins-openai`, `livekit-plugins-deepgram`, `livekit-plugins-silero`, dll.).
   - **Tooling Dokumentasi & Bukti Tes:**
     - Pastikan tooling render **PDF** (Playwright / Chromium headless) siap dipakai untuk membuat laporan PDF final.
     - Siapkan panduan/skrip bantuan **Video Recording** (OBS / screen recorder OS atau Playwright video capture) agar setiap sesi tes 4 kandidat punya rekaman video nyata.
   - **Antigravity Skills:** Jika ada *skill* relevan yang tersedia di lingkungan Antigravity (misalnya PDF generation, browser/QA testing, atau LiveKit/Python workflow), aktifkan/install sesuai kebutuhan task.

---

## 4. Standar Pengujian Apple-to-Apple, Video Recording & Output PDF

Seluruh 4 kandidat harus diuji dengan skenario yang sama persis:
- **Sapaan Pembuka:** *"Hey selamat datang, apakah ada yang bisa dibantu?"*
- **Bahasa:** Bahasa Indonesia natural (otomatis beralih ke Bahasa Inggris jika tamu berbahasa Inggris), jawaban singkat 2–3 kalimat.
- **Knowledge Base:** Daftar harga sewa mobil Easy Rent Bali (Brio/Agya, Avanza/Xpander, Innova Reborn/Zenix, Hiace), antar-jemput Bandara DPS, syarat lepas kunci WNI/WNA, dan alur booking.
- **3 Pertanyaan Uji Wajib di Setiap Video Record:**
  1. *"Berapa harga sewa Avanza lepas kunci dan dengan sopir?"*
  2. *"Apakah ada layanan antar jemput ke Bandara Ngurah Rai?"*
  3. *"What are the requirements for foreigners to rent a car?"* *(uji switch bahasa + interupsi/barge-in)*

### Deliverable Wajib untuk Head of IT (Deadline: 29 Des 2026)
1. **Aplikasi Sandbox Lokal Berbasis LiveKit** yang bisa berganti antar 4 kandidat (`SpatialReal`, `Simli`, `MeshLite`, `bitHuman`) via `.env` tanpa merusak kode kandidat lain.
2. **4 File Video Recording** (disimpan di folder `recordings/` lokal untuk diunggah ke Notion/Drive) yang memperlihatkan respons audio, *lip-sync*, ekspresi, dan latensi masing-masing kandidat.
3. **Laporan PDF Final (`easy-rent-final-eval-livekit-4-avatars.pdf`)** yang memuat:
   - Matriks perbandingan teknis 4 kandidat (LiveKit integration, latensi, *lip-sync*, tingkat ekspresivitas 1–5, *barge-in*, kualitas suara ID/EN).
   - Perbandingan harga/kuota gratis & estimasi biaya produksi.
   - Ringkasan hasil uji + referensi nama file video recording masing-masing kandidat.
   - Rekomendasi akhir untuk Head of IT (dan catatan kesiapan sebelum deploy ke Zeabur/preview links).

---

## 5. Prompt Otonom Siap Tempel ke Antigravity

Salin dan tempel prompt berikut ke chat **Antigravity** (di workspace root project `Live-Avatar-3D-Survey-Customer`):

```markdown
Baca penuh `@rencana_evaluasi_final_livekit_4_avatar.md` dan kerjakan revisi evaluasi final dari Head of IT secara terstruktur di local machine (jangan deploy ke Zeabur dulu).

### LANGKAH 1 — KEAMANAN & GIT CHECK (WAJIB PERTAMA)
1. Jalankan `git remote -v` dan `git status` untuk memastikan repo terhubung ke `Live-Avatar-3D-Survey-Customer`.
2. **SEGERA** tambahkan `local_secrets_livekit_avatar.md`, `agent/.env`, `agent/.env.local`, dan `recordings/` ke `.gitignore` agar file kredensial & video tidak pernah ter-push ke GitHub.
3. Buat branch baru dari `main` terbaru: `feat/final-eval-livekit-4-avatars`.

### LANGKAH 2 — INSTALL SKILL & DEPENDENCIES + SYNC KREDENSIAL
1. Install semua skill, CLI, dan dependencies yang diperlukan untuk menyelesaikan task Notion ini (Next.js LiveKit client/server SDK via Bun, Python LiveKit Agents worker via `uv`/`venv`, plugin resmi SpatialReal, Simli, MeshLite, bitHuman, serta tooling render PDF).
2. Baca `@local_secrets_livekit_avatar.md` dan sinkronkan seluruh nilai yang sudah saya isi ke `.env.local` dan `agent/.env` secara otomatis (jangan hapus baris comment lama di `.env.local`, dan **JANGAN PERNAH** menampilkan isi API key/secret di chat atau log).
3. Jika ada kredensial kandidat yang masih kosong di `local_secrets_livekit_avatar.md`, tetap bangun kerangka integrasinya dengan guard yang rapi (`PROVIDER_UNCONFIGURED`) dan beri tahu saya variabel mana yang masih kosong.

### LANGKAH 3 — IMPLEMENTASI SANDBOX LIVEKIT 4 KANDIDAT
1. Bangun unified LiveKit Room token endpoint di Next.js + UI sandbox lokal dengan tombol pilih/status 4 kandidat (`SpatialReal`, `Simli`, `MeshLite`, `bitHuman`), indikator status, live transcript, tombol Mute/Unmute, dan cleanup koneksi WebRTC wajib saat ditutup.
2. Bangun LiveKit Agent worker yang membaca `ACTIVE_AVATAR_PROVIDER` dan menggunakan Knowledge Base + sapaan Easy Rent Bali yang seragam untuk keempat kandidat.
3. Jalankan typecheck, lint, dan build sampai 0 error, lalu berikan perintah singkat untuk menjalankan frontend + agent worker di localhost agar saya bisa langsung tes dan merekam video (video record) tiap kandidat.

### LANGKAH 4 — SIAPKAN GENERATOR PDF FINAL
Siapkan script generator PDF `easy-rent-final-eval-livekit-4-avatars.pdf` agar begitu saya selesai merekam video ke-4 kandidat dan memberikan catatan hasil tesnya, kamu bisa langsung merender PDF final yang rapi untuk Head of IT.
```