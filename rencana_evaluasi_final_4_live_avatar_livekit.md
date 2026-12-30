# Rencana Evaluasi Final — 4 Live Avatar 3D (LiveKit) | Easy Rent Bali

> **Penutupan penugasan — 30 Desember 2026:** Empat kandidat selesai dicoba dan didokumentasikan sesuai keputusan user: SpatialReal dan Simli berhasil live; MeshLite render BLOCKED (dugaan kuota/paket belum terkonfirmasi); bitHuman Cloud BLOCKED oleh paket API/SDK (403 PLAN_REQUIRED, akun Free). Ini bukan 4/4 acceptance seragam atau siap produksi. SpatialReal/MeshLite memakai render browser dengan layanan vendor, Simli/bitHuman memakai cloud; tidak ada sistem end-to-end self-hosted yang diuji. Lihat penutupan pada `LAPORAN_PERBANDINGAN_FINAL_LIVE_AVATAR.md` dan instruksi lengkap `PROMPT_ANTIGRAVITY_PDF_FINAL_HEAD_IT.md`. Ekspor revisi PDF berikutnya menjadi tugas Antigravity, bukan pekerjaan aplikasi baru.

Dokumen ini menjadi panduan utama (Single Source of Truth) untuk implementasi, pengujian **Desktop & Mobile**, hingga penyusunan **Executive Decision Report** bagi Head of IT dalam memilih platform Live Avatar 3D terbaik untuk layanan pelanggan dan operasional staf Easy Rent Bali.

---

## 1. Tujuan & Ruang Lingkup Evaluasi

1. Membandingkan **4 kandidat Live Avatar 3D** secara objektif (*apple-to-apple*) menggunakan jalur audio, otak AI, dan suara yang 100% seragam.
2. Mendukung **klien mancanegara** (campur Bahasa Indonesia, Inggris, dan bahasa asing lainnya) secara otomatis tanpa tombol pindah bahasa manual.
3. Menyediakan **2 desain antarmuka responsif (Desktop & Mobile)** pada setiap kandidat karena mayoritas staf lapangan dan pelanggan mengakses layanan lewat smartphone.
4. Menghasilkan **Laporan Perbandingan Final (Executive Report)** berisi rincian harga API resmi dari masing-masing website, simulasi biaya operasional bulanan, dan *Decision Matrix* agar Head of IT dapat langsung mengambil keputusan.

---

## Pembaruan Keputusan Riset — 28 Desember 2026

User telah ACC kelancaran Simli dengan Eric, tetapi meminta suara Indonesia native. Standar terbaru untuk Simli final, MeshLite dan bitHuman adalah shared `edge-tts` / `id-ID-ArdiNeural`, mono PCM16k. Deepgram nova-3 multi dan sub2api gpt-6-luna tetap. Edge tidak memerlukan API key, namun tidak ada jaminan unlimited/SLA dan latensi tinggi telah terukur. Azure AI Speech resmi Ardi atau ElevenLabs Starter dengan voice ID native perlu dievaluasi untuk produksi. Evidence SpatialReal/Eric tetap historis; jangan menganggap TTS empat kandidat identik sampai perbedaan ini diselesaikan sebelum Fase8.

Fondasi terbaru MeshLite dibuat dari `4594315` (Simli final), bukan main lama; hanya adapter/dependensi provider yang diganti. Tidak checkout main pada worktree ini. Aturan UI, env, jurnal dan verifikasi di bawah tetap berlaku. Tabel ElevenLabs di bawah adalah baseline awal; biaya produksi TTS harus mengikuti keputusan produksi yang diverifikasi di Fase8.

## 2. Arsitektur Core Pipeline (Seragam untuk 4 Kandidat)

Seluruh kandidat menggunakan arsitektur **LiveKit Agents** agar pengujian fokus menilai kualitas render wajah, sinkronisasi bibir (*lip-sync*), latensi video, dan stabilitas tiap penyedia avatar:

| Komponen | Layanan | Konfigurasi Wajib | Peran |
| :--- | :--- | :--- | :--- |
| **Jalur Video & Audio** | **LiveKit Cloud** | `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | WebRTC real-time room (Desktop & Mobile) |
| **Telinga (STT)** | **Deepgram** | Model `nova-3`, parameter `language="multi"` | Transkripsi & *multilingual code-switching* |
| **Otak (LLM)** | **Shared LLM Perusahaan (`sub2api`)** | Model `gpt-6-luna` + Knowledge Base Easy Rent Bali | Auto-detect bahasa tamu & balas di bahasa yang sama |
| **Suara (TTS)** | **ElevenLabs** | Model `eleven_flash_v2_5` | Sintesis suara multibahasa latensi rendah |
| **Wajah 3D (Avatar)** | **4 Kandidat Plug-and-Play** | 1 Branch Git terpisah per kandidat | Render video avatar & *lip-sync* real-time |

---

## 3. Manajemen Keamanan, Kredensial Lokal & Aturan Ketat `.env.local`

* **Sumber Kredensial Tunggal:** Seluruh API key evaluasi LiveKit disimpan secara lokal pada `template_kredensial_lokal_jangan_di_commit.md` (status wajib ter-ignore di `.gitignore`).
* **Aturan Ketat Non-Destruktif `.env.local` (WAJIB DIPATUHI `sync-local-env.mjs`):**
  1. **Dilarang Menghapus Konfigurasi Platform Lama:** Seluruh API key, konfigurasi benchmark sebelumnya (`ANAM_*`, `HEDRA_*`, `PROTOFACE_*`, `LUNA_*`, `PROVIDER_*_ENABLED`, `FACE_ID_SIMLI`, `SIMLI_AGENT_ID`, `SIMLI_SESSION_MODE`, `BITHUMAN_API_ENDPOINT`), dan seluruh baris komentar (`#`) di `.env.local` **WAJIB dipertahankan utuh** agar demo lama tetap bisa dijalankan kapan saja.
  2. **Anti-Duplikat (Wajib *Update In-Place*):** Jika nama variabel dari file template sudah ada sebelumnya di `.env.local` (contoh: `ACTIVE_AVATAR_PROVIDER`, `SIMLI_API_KEY`, `BITHUMAN_API_KEY`, `BITHUMAN_AGENT_CODE`), skrip `sync-local-env.mjs` **WAJIB memperbarui nilainya langsung pada baris yang sudah ada (*in-place*)** — dilarang menambah baris baru dengan nama variabel yang sama di bagian bawah agar tidak terjadi bentrok pembacaan `dotenv` di Next.js.
  3. **Tambahkan Variabel Baru dengan Rapi:** Hanya variabel yang benar-benar belum ada di `.env.local` yang ditambahkan ke blok `# === LiveKit Final Evaluation (Synced from local credential template) ===` di bagian bawah.
  4. **Sinkronisasi Dual Target:** Setiap kali `npm run dev` dijalankan, `sync-local-env.mjs` otomatis menyinkronkan variabel yang relevan ke `.env.local` (frontend/Next.js) dan `agent/.env` (LiveKit Agent Python).
* **Aturan Git & Privasi Ketat:**
  * Dilarang keras men-track atau meng-commit `.env.local`, `agent/.env`, `template_kredensial_lokal_jangan_di_commit.md`, `agent/.venv/`, serta file rekaman video (`artifacts/recordings/*.mp4|*.webm`).
  * Dilarang keras mencetak, menampilkan, atau menyalin nilai asli API key/secret di log terminal, output chat, maupun dokumen laporan (hanya boleh menyebutkan nama variabelnya saja).

---

## 4. Strategi Branch Git (1 Branch per Kandidat)

Setiap branch dibuat bersih dari `origin/main` (non-destruktif terhadap kode benchmark sebelumnya):

| Urutan | Branch Git | Kandidat Avatar | Status Kredensial | Website Resmi (Sumber Cek Harga) |
| :--- | :--- | :--- | :--- | :--- |
| **1/4** | `feat/livekit-1-spatialreal` | **SpatialReal** | Cek `SPATIALREAL_*` | `https://spatialreal.ai` |
| **2/4** | `feat/livekit-2-simli` | **Simli** | Siap (`SIMLI_*`) | `https://simli.com` |
| **3/4** | `feat/livekit-3-meshlite` | **MeshLite** | Auth PASS setelah publishable Test diselaraskan; SDK1.11.87; render BLOCKED iframe403/AVATAR_TIMEOUT; kuota belum terkonfirmasi | `https://meshlite.io` |
| **4/4** | `feat/livekit-4-bithuman` | **bitHuman** | Retest30Desember: key valid, akun aktif/Free, mint200 lalu Cloud403 PLAN_REQUIRED; browser mengonfirmasi gate yang sama | `https://bithuman.ai` |

---

## 5. Standar Dual Design UI/UX (Desktop & Mobile)

Setiap kandidat **wajib** memiliki tampilan rapi, fungsional, dan teruji pada **2 form factor** berikut:

### A. Desain Desktop (`>= 1024px`, Target Uji: `1440x900`)
* **Layout Split / Stage Lebar:** Area video avatar 3D dominan di sisi kiri/tengah dengan rasio natural (tidak terpotong/gepeng), dilengkapi panel **Live Transcript** permanen di sisi kanan.
* **Header Status:** Menampilkan nama provider aktif, indikator status koneksi (`READY / CONNECTING / LIVE`), serta indikator aktivitas AI (*Listening / Thinking / Speaking*).
* **Control Bar Bawah:** Tombol Mulai/Akhiri Percakapan, Mute/Unmute Mikrofon, tombol Interupsi (*Barge-in*), dan indikator level suara mikrofon.

### B. Desain Mobile (`360px – 430px`, Target Uji: `390x844` Portrait — Prioritas Staf & Klien)
* **Full-Viewport Mobile-First:** Menggunakan tinggi `100dvh` (aman dari address bar Chrome Android & Safari iOS) dengan `env(safe-area-inset-bottom)` agar tombol tidak tertutup gesture bar HP.
* **Fokus Video Avatar:** Area video avatar menempati **55%–65% bagian atas layar** dengan cropping proporsional (`object-cover` fokus ke wajah/bahu) agar ekspresi dan gerak bibir terlihat jelas di layar kecil.
* **Live Transcript Adaptif (Collapsible / Floating):**
  * Mode default menampilkan **caption ringkas 2–3 baris terakhir** (overlay semi-transparan di bawah wajah avatar) agar tidak memakan ruang layar.
  * Tersedia tombol/drawer untuk membuka riwayat transkrip lengkap (*bottom sheet*) bila staf atau pelanggan ingin membaca ulang informasi harga/persyaratan.
* **Thumb-Friendly Bottom Control Bar:**
  * Tombol utama diletakkan di area jangkauan ibu jari bagian bawah dengan ukuran minimal **`48x48px`** dan jarak antar tombol yang nyaman.
  * Kontrol inti: **Mulai/Stop Sesi**, **Mute/Unmute Mic**, **Interupsi (Barge-in)**, dan **Toggle Transcript**.
* **Kompatibilitas Browser Mobile:**
  * Penanganan eksplisit izin mikrofon & autoplay audio (`AudioContext` resume pada gesture klik pertama pengguna) untuk Chrome Android dan Safari iOS.
  * Tanpa *horizontal overflow* (`overflow-x-hidden`), teks tetap terbaca tanpa zoom manual.

---

## 6. Skenario Pengujian Seragam (Per Kandidat)

Setiap kandidat diuji pada **Desktop** dan **Mobile (DevTools Mobile Viewport `390x844` dan/atau perangkat HP asli)** menggunakan naskah identik:

1. **Sapaan Awal Otomatis:** Memastikan avatar otomatis menyapa: *"Hey selamat datang, apakah ada yang bisa dibantu?"*
2. **Pertanyaan 1 (Bahasa Indonesia — Harga):** *"Berapa harga sewa Avanza lepas kunci dan dengan sopir?"*
3. **Pertanyaan 2 (Bahasa Indonesia — Layanan):** *"Apakah ada layanan antar jemput ke Bandara Ngurah Rai?"*
4. **Pertanyaan 3 (Bahasa Inggris + Uji Barge-in/Interupsi):** *"What are the requirements for foreigners to rent a car?"* — lalu potong pembicaraan avatar di tengah kalimat untuk menguji kecepatan respons interupsi.
5. **Uji Mobile Usability:** Pastikan wajah avatar tidak terpotong di layar portrait, tombol mudah ditekan dengan satu tangan, audio keluar lancar, dan transkrip tidak menutupi wajah avatar.

### Artefak Bukti Wajib per Kandidat
* Screenshot Desktop: `artifacts/screenshots/<provider>-desktop.png`
* Screenshot Mobile: `artifacts/screenshots/<provider>-mobile.png`
* Rekaman Video + Audio (lokal, gitignored): `artifacts/recordings/<provider>-demo.mp4` (atau `.webm`)

---

## 7. Tahapan Eksekusi (Fase 0 – Fase 4)

* **Fase 0 — Fondasi & Keamanan:** Setup LiveKit Cloud, `sync-local-env.mjs`, `agent/.venv`, knowledge base Easy Rent Bali, dan penguncian `.gitignore`.
* **Fase 1 — Branch 1/4 (`feat/livekit-1-spatialreal`):** Implementasi SpatialReal + Dual Design (Desktop & Mobile) + Voice Pipeline Multilingual (`nova-3` + `gpt-6-luna` + `eleven_flash_v2_5`) → Verifikasi → Uji & Rekam.
* **Fase 2 — Branch 2/4 (`feat/livekit-2-simli`):** Implementasi Simli + Dual Design (Desktop & Mobile) + Voice Pipeline Multilingual → Verifikasi → Uji & Rekam.
* **Fase 3 — Branch 3/4 (`feat/livekit-3-meshlite`):** Implementasi MeshLite + Dual Design (Desktop & Mobile) + Voice Pipeline Multilingual → Verifikasi → Uji & Rekam.
* **Fase 4 — Branch 4/4 (`feat/livekit-4-bithuman`):** Implementasi bitHuman + Dual Design (Desktop & Mobile) + Voice Pipeline Multilingual → Verifikasi → Uji & Rekam.

### 7.1 Aturan Wajib Jurnal Progres Tunggal (`artifacts/jurnal_progres_evaluasi.md`)

Agar data laporan akhir dan ekspor PDF untuk Head of IT 100% akurat (bukan perkiraan memori di akhir proyek), AI Agent (Antigravity) **WAJIB** memelihara satu file jurnal lokal lintas branch di **`artifacts/jurnal_progres_evaluasi.md`** dengan aturan berikut:

* **Tetap Lokal (Lintas Branch Tanpa Konflik):** File ini disimpan di folder lokal `artifacts/` dan **dilarang ikut di-stage atau di-commit ke Git** agar isinya tetap utuh terbawa dari Branch 1/4 hingga Branch 4/4 tanpa *merge conflict*.
* **Wajib Diperbarui di Setiap Akhir Task / Prompt:** Setiap kali AI menyelesaikan implementasi, perbaikan bug, verifikasi build, atau menerima *feedback* hasil tes langsung dari user, AI **WAJIB** mencatat progresnya sebelum menutup jawaban.
* **Struktur 2 Lapis Wajib di Dalam Jurnal:**
  1. **Tabel Ringkasan Status 4 Kandidat (bagian atas — diperbarui *in-place*):** Status branch, status `READY`, hasil uji Desktop (`1440x900`) & Mobile (`390x844`), metrik utama (*load/join time*, audio/greeting, *lip-sync*, multibahasa, interupsi), serta path screenshot.
  2. **Log Kronologis per Kandidat (4 Seksi: SpatialReal, Simli, MeshLite, bitHuman — bersifat *append-only*, dilarang menghapus catatan lama):** Setiap entri wajib mencatat `Tanggal & Branch`, `Pekerjaan / Perbaikan yang Dilakukan`, `Angka Teknis Terukur`, `Kendala Nyata & Solusinya`, `Hasil Uji Langsung User`, dan `Path Bukti Visual`.
* **Sumber Wajib Fase 8 (Finishing):** Saat menyusun `LAPORAN_PERBANDINGAN_FINAL_LIVE_AVATAR.md` dan versi PDF untuk Head of IT, AI **WAJIB membaca `artifacts/jurnal_progres_evaluasi.md` secara utuh** sebagai dasar fakta seluruh skor, kelebihan/kekurangan, dan catatan stabilitas.

---

## 8. FASE TERAKHIR (FINISHING) — Penyusunan Executive Decision Report (Diisi Penuh oleh AI)

**WAJIB dikerjakan dan diisi penuh 100% oleh AI Agent (Antigravity) setelah seluruh 4 kandidat selesai diimplementasikan dan diuji (Desktop & Mobile).**

* **Aturan Mutlak Laporan Final:** Head of IT **TIDAK** melakukan testing dan **TIDAK** mengisi tabel penilaian apa pun. Seluruh angka harga API, simulasi biaya, skor evaluasi, total skor berbobot, catatan perbandingan, hingga rekomendasi pemenang **WAJIB sudah terisi matang oleh AI** berdasarkan data hasil uji nyata, log performa, dan verifikasi harga resmi. **Dilarang menyisakan placeholder kosong** (`[Isi...]`, `/5`, `0.00`, `$...`) pada file laporan akhir.
* Output laporan final disimpan di **`LAPORAN_PERBANDINGAN_FINAL_LIVE_AVATAR.md`** (siap baca & siap langsung diputuskan oleh Head of IT, serta siap diekspor ke PDF di `pdf_documentation/`).

### 8.1 Ringkasan Eksekutif & Rekomendasi Keputusan
* **Rekomendasi Utama (Best Overall untuk Easy Rent Bali)** beserta alasan kuat berbasis data uji.
* **Opsi Paling Hemat Biaya (Best Value / Cost-Effective)**.
* **Opsi Terbaik untuk Mobile (Staf & Pelanggan Smartphone)**.

### 8.2 Rincian Harga API Resmi & Simulasi Biaya Bulanan
Lakukan verifikasi data harga terbaru dari halaman pricing resmi tiap penyedia AI, lalu susun dalam 3 tabel:

**A. Tabel Harga API Penyedia Avatar (4 Kandidat)**

| Penyedia Avatar | Paket Free / Trial | Model Harga Berbayar | Estimasi Biaya per Menit | Batas Concurrency / Limit | Link Halaman Pricing Resmi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SpatialReal** | `[Isi hasil verifikasi]` | `[Isi hasil verifikasi]` | `[Isi $/menit]` | `[Isi limit]` | `https://spatialreal.ai` |
| **Simli** | `[Isi hasil verifikasi]` | `[Isi hasil verifikasi]` | `[Isi $/menit]` | `[Isi limit]` | `https://simli.com` |
| **MeshLite** | `[Isi hasil verifikasi]` | `[Isi hasil verifikasi]` | `[Isi $/menit]` | `[Isi limit]` | `https://meshlite.io` |
| **bitHuman** | `[Isi hasil verifikasi]` | `[Isi hasil verifikasi]` | `[Isi $/menit]` | `[Isi limit]` | `https://bithuman.ai` |

**B. Tabel Harga Core Stack Pendukung (Biaya Tetap Bersama)**

| Komponen Core | Penyedia | Kuota Free Tier | Tarif Berbayar | Estimasi Biaya per Menit |
| :--- | :--- | :--- | :--- | :--- |
| **WebRTC Transport** | LiveKit Cloud | `[Verifikasi]` | `[Verifikasi]` | `[Isi $/menit]` |
| **STT (Multilingual)** | Deepgram (`nova-3`) | `[Verifikasi]` | `[Verifikasi]` | `[Isi $/menit]` |
| **TTS (Multilingual)** | ElevenLabs (`eleven_flash_v2_5`) | `[Verifikasi]` | `[Verifikasi]` | `[Isi $/menit]` |
| **LLM (Otak AI)** | Internal `sub2api` (`gpt-6-luna`) | Internal Perusahaan | Internal / Existing | `$0 (infrastruktur internal)` |

**C. Simulasi Total Biaya Operasional Bulanan (Avatar + Core Stack)**

| Skenario Pemakaian | SpatialReal | Simli | MeshLite | bitHuman |
| :--- | :--- | :--- | :--- | :--- |
| **Ringan (100 menit/bulan)** | `$... / Rp...` | `$... / Rp...` | `$... / Rp...` | `$... / Rp...` |
| **Menengah (500 menit/bulan)** | `$... / Rp...` | `$... / Rp...` | `$... / Rp...` | `$... / Rp...` |
| **Tinggi (2.000 menit/bulan)** | `$... / Rp...` | `$... / Rp...` | `$... / Rp...` | `$... / Rp...` |

### 8.3 Table Matrix Perbandingan Lengkap (Wajib Diisi & Dihitung Penuh oleh AI)
**Instruksi untuk AI Agent:** Berdasarkan seluruh hasil pengujian nyata (Desktop & Mobile), bukti screenshot, log teknis, dan data harga resmi dari keempat provider, **AI WAJIB mengisi seluruh nilai skor (skala 1 = Kurang s.d. 5 = Sangat Baik), menghitung Total Skor Berbobot secara akurat, menulis catatan perbandingan konkret per baris, dan menentukan pemenangnya.** Laporan yang diserahkan ke Head of IT harus sudah final (tinggal dibaca untuk pengambilan keputusan):

| Kriteria Evaluasi | Bobot | SpatialReal | Simli | MeshLite | bitHuman | Catatan Perbandingan (Diisi AI) |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **1. Efisiensi Harga API & Skalabilitas** | 25% | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi perbandingan biaya/menit & paket resmi]` |
| **2. Performa & UX Mobile (Staf & Klien)** | 20% | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi hasil uji viewport mobile, FPS, kenyamanan tombol]` |
| **3. Kualitas Visual, Ekspresi & Lip-Sync** | 20% | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi hasil uji sinkronisasi bibir & kualitas render 3D]` |
| **4. Latensi Respons & Interupsi (Barge-in)** | 15% | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi hasil uji kecepatan respon & potong bicara]` |
| **5. Akurasi Multibahasa (ID/EN/Asing)** | 10% | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi hasil uji switch bahasa Indonesia–Inggris]` |
| **6. Kemudahan Setup, Stabilitas & Maintenance** | 10% | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi: X/5]` | `[AI isi stabilitas SDK, error selama tes, kemudahan deploy]` |
| **TOTAL SKOR BERBOBOT (Maks. 5.00)** | **100%** | **`[AI hitung]`** | **`[AI hitung]`** | **`[AI hitung]`** | **`[AI hitung]`** | **Rekomendasi Pemenang (Hasil AI): `[AI tentukan]`** |

### 8.4 Ringkasan Kelebihan, Kekurangan & Risiko per Kandidat
* Tabel ringkas **Pros, Cons, Risiko Teknis, dan Kecocokan Use Case** untuk SpatialReal, Simli, MeshLite, dan bitHuman.

### 8.5 Lampiran Bukti Visual (Desktop & Mobile)
* Perbandingan tangkapan layar **Desktop vs Mobile** untuk keempat kandidat (diambil dari `artifacts/screenshots/`).
* Daftar referensi branch Git (`feat/livekit-1-...` s.d. `feat/livekit-4-...`) dan daftar file rekaman uji suara lokal.

### 8.6 Rekomendasi Action Plan Go-Live
* Langkah teknis lanjutan setelah Head of IT memilih 1 pemenang (upgrade paket API, custom avatar/branding Easy Rent Bali, deploy LiveKit Agent ke server/cloud, dan integrasi ke aplikasi internal/web).
## Disposisi Kandidat3/4 dan4/4 — 29Desember2026

User mengizinkan MeshLite dicatat BLOCKED autentikasi (401KEY_INVALID meski secret diganti) dan lanjutbitHuman. bitHumanpluginresmi Cloud tersedia tanpa.imx; mintscopedtoken200, tetapicloudrender403PLAN_REQUIRED mensyaratkanCreatorAPI/SDK. Tidakupgradeberbayar. PipelineArdi/Deepgram/LunadanDualDesign tetap. Kedua kandidat memiliki implementasi/checkslokal tetapi belumlulusliveface/voice; tabel/peringkatfinal harusmembedakanBLOCKED/NOTTESTEDdarikegagalanquality. Janganmengklaim4/4voiceacceptanceselesaiataupemenangterbuktitanpabukti. Pricing/POdanrecaptureLIVEkandidatyangmemungkinkanperludireviewsebelumFase8.
