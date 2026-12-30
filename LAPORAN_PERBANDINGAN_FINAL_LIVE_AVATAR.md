# Laporan Perbandingan Final — Evaluasi 4 Live Avatar 3D (LiveKit) | Easy Rent Bali

## Penutupan evaluasi dan klasifikasi deployment — 30 Desember 2026

**Penugasan evaluasi 1/4–4/4 selesai sesuai keputusan user: 2 kandidat berhasil diuji live (SpatialReal, Simli), 2 kandidat berakhir BLOCKED (MeshLite, bitHuman).** Selesai berarti seluruh kandidat sudah dicoba dan hasilnya dicatat; bukan empat kelulusan voice acceptance atau kesiapan produksi.

| Uji | Hasil akhir | Bukti dan batas kesimpulan |
| :--- | :--- | :--- |
| 1/4 SpatialReal | **Berhasil diuji live** | Bukti historis suara/render dengan ElevenLabs Eric. Screenshot tersimpan READY, bukan LIVE; belum diuji ulang dengan Ardi secara seragam. |
| 2/4 Simli | **Berhasil diuji live** | Kelancaran Eric ACC user; Ardi lulus QA teknis dengan TTFA panjang 42,979 detik. Uji dengar subjektif Ardi/Inggris belum disahkan. |
| 3/4 MeshLite | **BLOCKED — render tidak berhasil** | Auth token pulih (696 ms), SDK 1.11.87; browser iframe HTTP 403 / AVATAR_TIMEOUT. User menduga kuota/paket, tetapi belum ada respons eksplisit atau bukti limit yang mengonfirmasinya. Kualitas live NOT TESTED. |
| 4/4 bitHuman Cloud | **BLOCKED — paket API/SDK** | Akun Free aktif dan key valid, mint HTTP 200, startup HTTP 403 PLAN_REQUIRED. Console menyatakan API/SDK mulai Creator; perlu entitlement berbayar atau trial yang diberikan vendor. Kredit tersedia tidak membuka entitlement tersebut. Kualitas live NOT TESTED. |

### Cloud vs self-hosted: jalur yang benar-benar dievaluasi

| Kandidat | Lokasi render avatar pada integrasi ini | Ketergantungan vendor | Self-hosted penuh yang diuji? |
| :--- | :--- | :--- | :--- |
| SpatialReal | **On-device / browser** (WebGL/WebGPU) | SDK/aset dan layanan penggerak/auth vendor; transport LiveKit Cloud | **Tidak** — render lokal di browser bukan server avatar self-hosted atau offline. |
| Simli | **Cloud** — renderer Simli; media melalui LiveKit | API/renderer vendor dan LiveKit Cloud | **Tidak** — tidak mengoperasikan renderer Simli sendiri. |
| MeshLite | **On-device / browser (rancangan resmi)**, player iframe dari vendor | Hosting player, session/auth/control plane MeshLite; LiveKit Cloud | **Tidak** — render aktual masih BLOCKED; tidak ada bukti self-hosted berhasil. |
| bitHuman Kadek | **Cloud** — jalur resmi plugin LiveKit | bitHuman Cloud dan LiveKit Cloud, tertahan entitlement paket | **Tidak** — runtime/model lokal `.imx` tidak dipakai atau diuji. |

**Kesimpulan arsitektur:** Simli dan bitHuman menggunakan renderer cloud; SpatialReal dan MeshLite memakai pendekatan render browser dengan layanan terkelola (hybrid). Next.js dan worker Python berjalan di mesin lokal, tetapi seluruh integrasi menggunakan **LiveKit Cloud**, STT Deepgram dan TTS eksternal; endpoint Luna dikelola perusahaan. Tidak ada stack end-to-end sepenuhnya self-hosted/offline dalam evaluasi ini. Opsi produk self-hosted tidak sama dengan deployment yang telah diuji.

Rujukan arsitektur: [SpatialReal Web / LiveKit](https://docs.spatialreal.ai/guide/rtc-livekit-client), [MeshLite docs](https://meshlite.io/docs), adapter Simli pada source `45943152`, serta adapter dan [QA bitHuman Cloud](docs/qa/bithuman-livekit.md). Lokasi render browser MeshLite adalah rancangan resmi, bukan hasil render yang sudah lolos di lingkungan ini.

Rekomendasi tetap shortlist bersyarat SpatialReal/Simli, bukan pemenang final yang telah lolos acceptance seragam. PDF berikutnya disusun Antigravity dengan instruksi lengkap di [PROMPT_ANTIGRAVITY_PDF_FINAL_HEAD_IT.md](PROMPT_ANTIGRAVITY_PDF_FINAL_HEAD_IT.md); PDF lama tetap arsip sampai revisi dihasilkan.

> **Revisi sumber laporan — 30 Desember 2026:** Data MeshLite di bawah sudah diperbarui: auth PASS (token696ms, secret tetap), SDK1.11.87; render tetap BLOCKED (QA iframe403/AVATAR_TIMEOUT, user mobilejoin450ms laluERROR); dugaan kuota belum terkonfirmasi. bitHuman diuji ulang: keyvalid, akunactive/Free, scopedmint200, startupCloud403PLAN_REQUIRED. PDF/HTML29Desember belum diregenerasi; Antigravity perlu menyesuaikan isi dan caption dengan revisi Markdown ini.

| Atribut Dokumen | Keterangan |
| :--- | :--- |
| **Tujuan** | *Executive Decision Report* untuk Head of IT — Easy Rent Bali |
| **Tanggal Penyusunan & Verifikasi Harga** | Harga: snapshot29Desember2026; pembaruan teknis hasil uji:30Desember2026 (bukan verifikasi ulang pricing) |
| **Lingkungan Pengujian** | Localhost Sandbox Only (`http://localhost:3000`, tanpa *hosted preview*, tanpa *production deploy*, tanpa koneksi database produksi) |
| **4 Kandidat Terkunci** | 1. **SpatialReal** · 2. **Simli (LiveKit)** · 3. **MeshLite** · 4. **bitHuman Cloud (Kadek / `expression-2`)** |
| **Status Keseluruhan** | **4/4 Diimplementasikan & Diuji Lokal · 2/4 Teruji Live (`SpatialReal`, `Simli`) · 2/4 `BLOCKED` Eksternal (`MeshLite`, `bitHuman Cloud`)** |
| **Sumber Kebenaran** | `rencana_evaluasi_final_4_live_avatar_livekit.md`, `HANDOFF_ANTIGRAVITY_LAPORAN_FINAL.md`, `artifacts/jurnal_progres_evaluasi.md` (lokal), `docs/handoff/live-avatar-evidence.json`, serta dokumen QA tiap branch (`git show`) |
| **Target PDF Resmi** | `pdf_documentation/evaluasi_final_livekit/easy-rent-evaluasi-final-4-live-avatar-livekit-head-it.pdf` |
| **Kepatuhan Keamanan** | **0 API key, 0 secret, 0 token, 0 SID, 0 auth header, dan 0 raw upstream body** dicantumkan dalam dokumen ini |

---

## 1. Ringkasan Eksekutif & Rekomendasi Keputusan Bersyarat

Keempat kandidat Live Avatar 3D yang ditetapkan untuk Easy Rent Bali telah diimplementasikan secara terisolasi pada empat branch Git terpisah dengan standar **Dual Design UI terkunci** (Desktop `1440×900` & Mobile-First `390×844` `100dvh`), kontrol *thumb-friendly* `≥ 48×48px`, fitur **1-klik template pertanyaan (`lk.chat`)** sejak Branch 2/4, dan arsitektur **LiveKit Agents**. Seluruh 4 kandidat lulus pemeriksaan lokal (`lint`, `typecheck`, `next build`, `agent --check`, serta suite unit test masing-masing branch).

Namun, **evaluasi ini TIDAK menghasilkan 4/4 kelulusan *live acceptance* yang seragam.** Sesuai keputusan manajemen/user pada 29 Desember 2026, daftar kandidat dipertahankan tanpa mengganti provider, merotasi key berulang, atau membeli paket berbayar di tengah riset. Hasil **`BLOCKED`** pada **MeshLite** dan **bitHuman Cloud** merupakan temuan evaluasi yang sah dan wajib menjadi pertimbangan langsung Head of IT:

1. **SpatialReal (`feat/livekit-1-spatialreal`) — Teruji Live (Baseline Historis TTS ElevenLabs `Eric`):** Render 3D *on-device* (WebGL) tercepat (`Load 1.367–7.215 ms`, `Join ~540–660 ms`), audio 24 kHz PCM sangat mulus (`2.431s/2.431s`, `max_gap 20 ms`), dan lolos uji suara live user di mobile. **Batas bukti:** masih menggunakan baseline TTS ElevenLabs Free `Eric` (logat Indonesia beraksen Inggris) dan screenshot yang tersimpan di manifest merekam state `READY` (bukan sesi `LIVE`).
2. **Simli LiveKit (`feat/livekit-2-simli`) — Teruji Live (Audio `Eric` ACC User; QA Teknis `Ardi` Lulus dengan TTFA Tinggi):** Render video cloud tajam native `768×768` (pernah `512px` pada satu run mobile cloud), join sangat cepat (`241–312 ms`), interupsi tombol `0,259–0,263s` & *spoken barge-in* `0,256s`. Kelancaran audio dengan `Eric` telah di-**ACC** user. Setelah beralih ke TTS riset `edge-tts` `id-ID-ArdiNeural` (PCM 16 kHz), QA teknis jawaban panjang lulus (`PCM 70,690s`, `remote 62,660s`, `loss 0`, `jitter 2 ms`, tanpa jeda internal `> 1s`), namun **TTFA tercatat sangat lambat (`42,979s`)** akibat *whole-reply prefetch* Edge TTS dan uji dengar subjektif `Ardi` / pelafalan Inggris masih *pending*.
3. **MeshLite (`feat/livekit-3-meshlite`) — auth PASS, render live BLOCKED:** publishable Test yang terdaftar di Console diselaraskan; helper Python resmi menerbitkan token dalam696ms dengan secret yang sama. SDK diperbarui ke1.11.87;6Python+7Bun dan checks lokal lulus. Browser QA menolak dokumen iframeHTTP403, laluAVATAR_TIMEOUT; uji user mobile360×800 juga gagal tampil setelah LiveKitjoin450ms. Kuota adalah hipotesis yang belum terkonfirmasi, bukan sebab pasti. Wajah, suara, lip-sync, FPS dan duplex NOT TESTED.401KEY_INVALID adalah riwayat sebelum perbaikan publishable, bukan status auth terkini.
4. **bitHuman Cloud — Kadek (`feat/livekit-4-bithuman`) — BLOCKED akses akun:** uji ulang30Desember dengan key sama mengonfirmasi validtrue dan akunactive/Free. SDK resmi memilih rute dalam1199ms, scopedmint200 tercapai2058ms sejak awal, tetapi startupCloud403PLAN_REQUIRED. Room diagnostik0tersisa. Perbaikan transport source76a14ed dipertahankan; tidak ada indikasi bahwa mengganti key menyelesaikan gate API/SDK. Tidak ada face/audio Cloud yang berhasil; kualitas live NOT TESTED.

### Rekomendasi Keputusan Sementara (Conditional Shortlist) untuk Head of IT

Karena 2 kandidat berstatus `BLOCKED` dan 2 kandidat yang lolos live memiliki perbedaan baseline TTS (`Eric` vs `Edge Ardi`), **dokumen ini tidak menetapkan pemenang mutlak 4/4 secara prematur**, melainkan merekomendasikan **Keputusan Shortlist Bersyarat** berikut:

| Kategori Keputusan | Rekomendasi | Skor / Basis | Alasan Utama & Syarat Wajib Sebelum Go-Live |
| :--- | :--- | :--- | :--- |
| **Shortlist #1 — Best Overall & Skala Menengah–Tinggi (Bersyarat)** | **SpatialReal** | **4,25 / 5,00** *(eligible — baseline Eric)* | Unggul di kecepatan *on-device* (`Load 1,37–2,42s` warm, `Join ~540–660 ms`), sangat hemat bandwidth (10–20 KB/s), dan biaya paket Starter **$19/bln** sudah mencakup hingga **2.200 menit avatar** (`~$0,0086/menit`, 5 sesi serentak). **Syarat:** uji ulang dengan TTS produksi Indonesia natural (**Azure AI Speech `id-ID-ArdiNeural`**), recapture screenshot `LIVE`, dan cek kelancaran WebGL pada HP Android kelas menengah staf lapangan. |
| **Shortlist #2 — Best Value Pilot (100–500 Menit) & Ramah HP Low-End (Bersyarat)** | **Simli (LiveKit)** | **4,00 / 5,00** *(eligible — Eric ACC + Ardi QA teknis)* | Biaya masuk paling rendah untuk pilot (**Hobby $10/bln** = 1.000 menit, 2 sesi serentak → total SaaS mulai **$11,33/bln ≈ Rp209.000/bln** dengan Azure S0), render avatar di cloud (HP tetap melakukan decode/playback video), video `768×768` tajam, dan satu-satunya kandidat dengan uji kontinuitas audio panjang (`60–76s`) + *barge-in* terukur (`0,256–0,263s`). **Syarat:** ganti riset `edge-tts` ke **Azure AI Speech resmi `id-ID-ArdiNeural`** untuk mengurangi TTFA `42,98s`, lalu ukur ulang hasilnya, lakukan uji dengar subjektif ID/EN, dan verifikasi toleransi *spin-up* cloud `5–11 detik`. |
| **Rekomendasi TTS Produksi (Wajib untuk Shortlist #1 atau #2)** | **Microsoft Azure AI Speech — `id-ID-ArdiNeural`** *(Alternatif: ElevenLabs Starter/Creator+)* | **$15 / 1 juta karakter** *(Free F0: 500k char/bln)* | Memberikan suara pria Indonesia **native `Ardi` yang sama** dengan fase riset, **tetapi dengan SLA enterprise, latensi rendah real-time**, dan penghematan **>$84/bln** dibanding ElevenLabs Pro pada volume 2.000 menit/bulan. Jangan memakai `edge-tts` riset untuk produksi karena tanpa SLA dan berlatensi tinggi. |
| **Status Cadangan (`BLOCKED`)** | **MeshLite** & **bitHuman Cloud** | **Tidak Eligible untuk skor kualitas live** | MeshLite: auth sudah pulih, render iframe403/AVATAR_TIMEOUT perlu pemeriksaan akses browser/vendor jika kelak dibuka kembali; kuota belum terkonfirmasi. bitHuman: Cloud403PLAN_REQUIRED pada akunFree memerlukan entitlement API/SDK resmi. Penugasan comparison tetap mencatat hasil ini tanpa pembelian atau keyrotation. |

---

## 2. Arsitektur Core Pipeline & Transparansi Perbedaan TTS

Evaluasi ini dirancang memakai jalur STT, LLM, dan WebRTC seragam di atas **LiveKit Agents (`1.9.7`)**, namun selama perjalanan uji terdapat **perubahan TTS berbasis permintaan user pada 28 Desember 2026** (dari ElevenLabs `Eric` yang beraksen Inggris ke riset `edge-tts` `id-ID-ArdiNeural` untuk aksen Indonesia natural). Sesuai standar transparansi evaluasi, perbedaan ini **wajib dibuka secara eksplisit** dan tidak boleh diklaim 100% seragam pada 4 kandidat:

| Komponen Core | Layanan & Konfigurasi | Branch 1 (`SpatialReal`) | Branch 2 Final (`Simli`) | Branch 3 (`MeshLite`) | Branch 4 (`bitHuman`) | Catatan Audit |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Transport WebRTC** | **LiveKit Cloud** (explicit `agent_name` dispatch) | Aktif (`easyrent-spatialreal`) | Aktif (`easyrent-simli`) | Aktif (`easyrent-meshlite`) | Aktif (`easyrent-bithuman`) | Seragam; isolasi worker per branch. |
| **STT (Telinga)** | **Deepgram `nova-3`**, `language="multi"` | Seragam | Seragam | Seragam | Seragam | Auto *code-switching* ID/EN/asing. |
| **LLM (Otak AI)** | **Internal `sub2api` (`gpt-6-luna`)** + KB Easy Rent Bali | Seragam | Seragam | Seragam | Seragam | Probe awal TTFT ~3,87s; total ~4,89s. |
| **TTS (Suara)** | **Perbedaan Tercatat** | **ElevenLabs `eleven_flash_v2_5`** (`Eric`, PCM 24 kHz, Free Tier) | **Fase A:** ElevenLabs `Eric` (ACC user)<br>**Fase B Final:** Shared **`edge-tts==7.4.3`** (`id-ID-ArdiNeural`, PCM 16 kHz) | Shared **`edge-tts==7.4.3`** (`id-ID-ArdiNeural`, PCM 16 kHz, *byte-identical* ke `4594315`) | Shared **`edge-tts==7.4.3`** (`id-ID-ArdiNeural`, PCM 16 kHz, *byte-identical* ke `4594315`) | **Tidak 100% identik antara Branch 1 vs 2–4.** |
| **Kontrol & UI** | Dual Design Desktop `1440×900` + Mobile `390×844` | Terkunci (`Copy` template) | Terkunci + **1-klik `lk.chat`** | Terkunci + **1-klik `lk.chat`** | Terkunci + **1-klik `lk.chat`** | 100% layout & proporsi stage identik. |

> **Peringatan Penting Mengenai TTS Riset (`edge-tts`):**
> 1. `edge-tts==7.4.3` mengakses endpoint daring Edge tanpa API key sehingga **tidak memiliki jaminan kuota tak terbatas, tidak memiliki SLA, dan bukan API produksi resmi Azure**. Pada pengujian nyata terjadi error *early-close* (`ConnectionClosedBeforeAudio`) sehingga adapter riset menerapkan *bounded prefetch* (`≤ 240 char/chunk`, maks 3 request paralel, tunggu MP3 selesai sebelum melepas PCM).
> 2. Kebijakan *prefetch* tersebut menghilangkan jeda internal `> 1s` pada Simli, tetapi menghasilkan **TTFA `42,979s`** pada jawaban Luna panjang (`20,814s` pada teks tetap). Angka **`42,979s` adalah baseline khusus Simli + Edge `Ardi`**, **bukan** metrik MeshLite maupun bitHuman.
> 3. Untuk tahap produksi, gunakan **Microsoft Azure AI Speech resmi (`id-ID-ArdiNeural`)** atau **ElevenLabs berbayar (Starter/Creator+)** setelah memverifikasi akses API terhadap voice Indonesia native (pada ElevenLabs Free Tier, pemanggilan API Voice Library native seperti `Wiraditya`, `Putra`, dan `Reihan` ditolak `HTTP 402 paid_plan_required`).

---

## 3. Status Faktual: Pemisahan Kesiapan Integrasi Lokal vs Evaluasi Live

Untuk mencegah kerancuan antara "kode berhasil di-build" dengan "avatar layak produksi", laporan ini memisahkan tegas **Kesiapan Integrasi Lokal** dari **Hasil Evaluasi Live & Batas Bukti**:

### 3.1 Kesiapan Integrasi Lokal & Kualitas Implementasi (4/4 PASS)

| Kandidat | Branch & Commit Basis | Plugin / SDK Resmi | Build, Lint, Typecheck & `agent --check` | Unit / Regresi Test Lokal | Dual Design UI (`1440×900` & `390×844`) | Keamanan Kredensial & Isolasi |
| :--- | :--- | :--- | :---: | :--- | :---: | :--- |
| **1. SpatialReal** | `feat/livekit-1-spatialreal`<br>`32e14816` | `livekit-plugins-spatialreal-ai==1.9.7` + `@spatialreal/web-sdk@1.0.0-beta.11` | **PASS** (0 error) | Pickling `forkserver` & readiness check PASS | **PASS** (`0 overflow`, stage `674×623` / `63%`, 4 tombol `86×56px`) | Secret server-only; `.env.local` 0 duplikat. |
| **2. Simli (LiveKit)** | `feat/livekit-2-simli`<br>`45943152` | `livekit-plugins-simli==1.9.7` + `livekit-client` | **PASS** (0 error) | **9 Python** (6 Edge + 3 Simli policy) + **1 Bun** PASS | **PASS** (`0 overflow`, panel `1180×840`, stage `674×623` / `63%`) | Publisher filter `simli-avatar-agent`; 0 duplikat. |
| **3. MeshLite** | `feat/livekit-3-meshlite`<br>`7729d85` (kode), `780085e` (disposisi) | `livekit-plugins-meshlite==0.4.0` + browser SDK1.11.87 | **PASS** (0error) | **6Python+7Bun PASS** | Layout historis1440×900/390×844 PASS; user retest360×800 tetapERROR | Secret server-only; publishable terdaftar,0duplikat. |
| **4. bitHuman Cloud** | `feat/livekit-4-bithuman`<br>`76a14ed` | `livekit-plugins-bithuman==1.9.7` + `bithuman==2.12.12` (`expression-2`, tanpa `.imx`) | **PASS** (0 error) | **20 Python** (6transport+8Cloud+6Edge) + **5 Bun** PASS | **PASS** (Setup + **simulasi error** `1440×900` & `390×844`, `0 overflow`, close `0` media) | Scoped runtime token server-bound (`mint`); master secret tidak pernah masuk room/browser. |

> **Catatan Audit:** `PASS` pada tabel 3.1 hanya membuktikan kesiapan integrasi lokal, isolasi cabang, dan ketertiban UI/error-handling — **tidak membuktikan** bahwa seluruh adapter pasti berjalan mulus pada sesi live vendor yang belum pernah terbuka.

### 3.2 Status Evaluasi Live, Metrik Terukur & Batas Bukti (2/4 Live Teruji · 2/4 BLOCKED)

| Kandidat | Status Evaluasi Live | Metrik Teknis Terukur | Uji Interupsi & Multibahasa | Batas Bukti & Hal yang Belum Teruji |
| :--- | :---: | :--- | :--- | :--- |
| **1. SpatialReal** | **LIVE TERUJI (Historis — Eric)** | • Load 3D on-device: `1.367 ms` (warm) – `7.215 ms` (cold)<br>• Join room: `~540–663 ms`<br>• Probe audio 24 kHz PCM: `2,431s / 2,431s`, `max_gap 20,0 ms`, `interrupted=false`<br>• Uji live mobile user: `Load 2.423 ms · Join 663 ms`, suara pria mulus, 0 console error | STT `nova-3 multi` + `gpt-6-luna` merespons Easy Rent Bali real-time; aksen ID masih berlogat Inggris (limitasi ElevenLabs Free `Eric`). | • Belum diuji ulang dengan TTS Indonesia native (`Ardi` / Azure Speech).<br>• Belum ada rekaman uji jawaban sangat panjang `60–70s` dan *spoken barge-in* terinstrumentasi seperti Simli.<br>• Screenshot manifest masih state `READY` (bukan `LIVE`). |
| **2. Simli (LiveKit)** | **LIVE TERUJI (Eric ACC · Ardi QA Teknis)** | • Join room: `241–312 ms`; First Video: `4,95–11,21s` (`768×768` desktop; `512px` juga teramati pada 1 run mobile cloud)<br>• **Fase Eric (ACC user):** PCM `33,21–76,42s` vs remote `33,22–76,40s`, `loss 0–5/1806`, `jitter 1–2 ms`<br>• **Fase Ardi (QA teknis):** Greeting `3,730s` / remote `2,980s`; Jawaban Luna `PCM 70,690s` / remote `62,660s`, `loss 0`, `jitter 2 ms`, **TTFA `42,979s`** (lambat) | • Tombol Interupsi: `clear→interrupted` `0,263s` (Eric) & `0,259s` (Ardi)<br>• *Spoken barge-in* sintetis (pertanyaan WNA): `VAD→clear 1,100s`, `clear→interrupted 0,256s`, balasan lanjutan `20,720s`<br>• 1-klik `lk.chat` lulus walau mic di-Mute | • Acceptance dengar subjektif user untuk suara `Ardi` dan pelafalan Bahasa Inggris **masih pending**.<br>• Perbedaan durasi source PCM vs remote (`70,69s` vs `62,66s`) tercatat secara jujur (tidak diklaim *sample-complete*).<br>• Screenshot manifest berasal dari era historis `Eric` (`LIVE`), bukan revisi `Ardi`. |
| **3. MeshLite** | **BLOCKED render; auth PASS** | Helper resmi tokenissued696ms dengan publickeyTestbaru/secretunchanged; workerready; SDK1.11.87loaded; QAiframe403/ERR_BLOCKED_BY_RESPONSE laluAVATAR_TIMEOUT; usermobilejoin450ms laluERROR | **NOT TESTED** untuk voice karena tidak ada renderlive. | Kuota belum terkonfirmasi. Join bukan firstframe/latensirespons. Tidak memberi skor kualitas fiktif;401hanya historis. |
| **4. bitHuman Cloud (Kadek)** | **BLOCKED: PLAN_REQUIRED pada akunFree** | Retest30Desember: validate200validtrue7197ms; account200active/Free933ms; route1199ms; scopedmint2002058mssejakawal; actualSDKstartup403PLAN_REQUIRED; roomQA0tersisa | **NOT TESTED** voice/face. | Akses API/SDK adalah gate akun; key baru tidak mengubahnya. Timeout lama dicatat historis; root transport sudah diperbaiki, bukan berarti entitlement terbuka. |

---

## 4. Rincian Harga API Resmi (Verifikasi 29 Desember 2026) & Simulasi Biaya Bulanan

Seluruh angka harga di bawah diverifikasi dari halaman publik dan dokumentasi resmi masing-masing vendor per **29 Desember 2026**. Harga dapat berubah sewaktu-waktu dan **wajib diverifikasi ulang terhadap invoice/penawaran resmi vendor sebelum penerbitan Purchase Order (PO)**.

### 4.1 Tabel A — Harga API Penyedia Avatar (4 Kandidat)

| Penyedia Avatar | Paket Free / Trial | Model Harga Berbayar (Bulanan / Tahunan) | Estimasi Biaya per Menit Avatar | Batas Concurrency & Durasi Sesi | Status Uji Live & Link Resmi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SpatialReal** | **$0/bln** — 500 kredit (~50 menit avatar-only atau ~4 menit managed agent); 2 sesi serentak; maks 10 menit/sesi (non-komersial) | Sistem kredit (1 menit avatar-only = 10 kredit):<br>• **Starter:** **$19/bln** ($15/bln tahunan) — 22.000 kredit (~2.200 menit avatar)<br>• **Build:** **$99/bln** ($79/bln tahunan) — 120.000 kredit (~12.000 menit)<br>• **Scale:** **$299/bln** ($239/bln tahunan) — 400.000 kredit (~40.000 menit)<br>• **Accelerate:** **$999/bln** (~140.000 menit) / **Enterprise:** Custom | **~$0,0070 – $0,0095 / menit** *(Avatar-only; efektif ~$0,0086/menit pada Starter terpakai penuh; on-device WebGL hemat bandwidth 10–20 KB/s)* | Starter: **5 serentak** (maks 30 menit/sesi)<br>Build: **20 serentak** (unlimited durasi)<br>Scale: **60 serentak** | **LIVE TERUJI (Eric)**<br>`https://spatialreal.ai` |
| **Simli (LiveKit)** | **$0/bln** — **50 menit/bln** (tanpa kartu kredit); 1 sesi serentak; avatar template | Kuota menit bulanan + *overage* per menit:<br>• **Hobby:** **$10/bln** — 1.000 menit ($0,01/menit; 1 custom avatar/bln)<br>• **Pro:** **$49/bln** — 5.500 menit ($0,0095/menit; 5 custom avatar/bln)<br>• **Scale:** **$249/bln** — 27.500 menit ($0,009/menit; 25 custom avatar/bln)<br>• **Enterprise:** Custom (hingga $0,005/menit, SLA 99,95%) | **$0,0090 – $0,0100 / menit** *(Cloud WebRTC video; Enterprise hingga $0,005/menit)* | Free: **1 serentak**<br>Hobby: **2 serentak**<br>Pro: **10 serentak**<br>Scale: **50 serentak** | **LIVE TERUJI (Eric ACC · Ardi QA)**<br>`https://simli.com` |
| **MeshLite** | **$0/bln** — avatar default tanpa batas waktu menit (tanpa kartu kredit) | **Flat-rate bulanan (*unlimited avatar minutes*)** berbasis jumlah sesi serentak:<br>• Paket pemula (tahunan) mulai **$5/bln** (referensi publik)<br>• **Creator:** **$21/bln** ($19/bln tahunan) — 4 custom avatar, tanpa watermark<br>• **Plus:** **$129/bln** ($99/bln tahunan) — 10 custom avatar<br>• **Business:** **$599/bln** ($499/bln tahunan) — 50 custom avatar, 3 proyek | **$0,00 / menit variabel** *(Flat-rate bulanan, *render on-device*; biaya efektif per menit turun seiring volume)* | Creator: **5 serentak**<br>Plus: **10 serentak**<br>Business: **50 serentak** (hingga 150) | **`BLOCKED` render (iframe403/AVATAR_TIMEOUT); authPASS** — angka di samping adalah referensi publik belum tervalidasi live<br>`https://meshlite.io` |
| **bitHuman Cloud (Kadek)** | Uji coba galeri web terbatas; **akses API/SDK Cloud ditolak pada Free (`HTTP 403 PLAN_REQUIRED`)** | Langganan wajib + sistem kredit ($1 ≈ 100 kredit = $0,01/kredit):<br>• **Creator:** **$20/bln** (~2.000 kredit/bln; pintu masuk wajib API/SDK)<br>• **Pro:** **$99/bln**<br>• **Business:** **$299/bln**<br>• **Enterprise:** **$999/bln** / Custom | • **Cloud Rendering:** **4 kredit/menit (~$0,04/menit)** *(menghitung waktu bicara + idle sesi aktif)*<br>• **On-Device / Self-Host SDK:** **2 kredit/menit (~$0,02/menit)** *(hanya detik bicara)*<br>• **Managed Voice Chat:** 10 kredit/menit (~$0,10/menit) | Creator: **3 serentak Cloud** *(melebihi batas → `403 CONCURRENCY_LIMIT_REACHED`)*<br>Pro/Business/Enterprise: lebih tinggi / custom | **`BLOCKED` (`403 PLAN_REQUIRED` & Timeout 20s)** — angka di samping adalah referensi publik belum tervalidasi live<br>`https://bithuman.ai` |

### 4.2 Tabel B — Harga Core Stack Pendukung (Biaya Tetap Bersama)

| Komponen Core | Penyedia | Kuota Free Tier | Tarif Berbayar Resmi (Verifikasi 29 Des 2026) | Estimasi Biaya per Menit Sesi | Catatan Produksi & Sumber |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **WebRTC Transport & Agent Hosting** | **LiveKit Cloud** | **Build ($0/bln):** 1.000 *agent session minutes*/bln, maks 5 sesi serentak, 1 deployment | • **Ship:** **$50/bln** (5.000 *agent minutes*, 20 serentak, 2 deployment)<br>• **Scale:** **$500/bln** (50.000 *agent minutes*, 600 serentak, region pinning, SOC 2)<br>• *Overage* menit agent: **$0,01/menit** | **$0** (≤ 1.000 menit Build) atau **$0,0100/menit** efektif di Ship/overage | Meter per detik (min 10 detik/sesi). Untuk SLA produksi >5 sesi serentak, wajib Ship ($50/bln). `https://livekit.io/pricing` |
| **STT (Multilingual)** | **Deepgram (`nova-3` `multi`)** | **$200 kredit gratis** (sekali pakai, tanpa kedaluwarsa, tanpa kartu kredit) | • **Pay-As-You-Go:** **$0,0058 / menit** streaming multilingual *(tarif list $0,0092/menit)*<br>• **Growth** (komitmen $4.000/thn): **$0,0050 / menit** | **$0,0058 / menit** *(hitung tanpa kredit promo agar realistis untuk anggaran rutin)* | Tagihan per detik tanpa pembulatan blok. `https://deepgram.com/pricing` |
| **TTS Produksi — Opsi Utama (Direkomendasikan)** | **Microsoft Azure AI Speech (`id-ID-ArdiNeural`)** | **Free F0:** **500.000 karakter/bln** gratis (terbatas rate/concurrency) | • **Standard Neural (S0 PAYG):** **$15 / 1.000.000 karakter** *(~$0,000015/karakter)*<br>• Neural HD: $22 / 1 juta karakter | **~$0,0075 / menit sesi** *(asumsi konservatif 500 karakter ucapan avatar per menit sesi)* | Suara Indonesia native **identik (`Ardi`)** dengan SLA produksi & latensi rendah. `https://azure.microsoft.com/en-us/pricing/details/cognitive-services/speech-services/` |
| **TTS Produksi — Opsi Alternatif** | **ElevenLabs (`eleven_flash_v2_5`)** | **Free ($0/bln):** 10.000 kredit (non-komersial; **blokir Voice Library API `HTTP 402`**) | API model Flash/Turbo = **0,5 kredit/karakter**:<br>• **Starter:** **$6/bln** ($5/bln tahunan; 30k kredit, tanpa overage)<br>• **Creator:** **$22/bln** (121k kredit, dukung overage/PAYG)<br>• **Pro:** **$99/bln** (600k kredit, 10 concurrent) | **~$0,045 – $0,060 / menit sesi** *(pada asumsi 500 char/menit = 250 kredit/menit)* | Membuka akses Voice Library Indonesia via API mulai Starter, namun biaya melonjak tajam di volume tinggi. `https://elevenlabs.io/pricing` |
| **TTS Riset Saat Ini (Non-Produksi)** | **`edge-tts==7.4.3`** (`id-ID-ArdiNeural`) | Tanpa API key / $0 tagihan API | **Tidak tersedia paket komersial / SLA** | **$0 (riset saja — DILARANG untuk komitmen produksi)** | Terbukti mengalami *early-close* & `TTFA 42,979s` pada jawaban panjang. |
| **LLM (Otak AI)** | **Internal Perusahaan `sub2api` (`gpt-6-luna`)** | Infrastruktur Internal Perusahaan | Internal / Existing (**$0 tagihan SaaS vendor baru**) | **$0 SaaS eksternal** *(catatan: biaya infrastruktur/token internal tetap ada di luar simulasi SaaS ini)* | **Penting:** internal tidak otomatis berarti seluruh biaya operasional nol; biaya server gateway, hosting worker Python/Next.js, dan kuota token internal tetap menjadi beban pos IT internal. |

### 4.3 Tabel C — Simulasi Total Biaya Operasional Bulanan (Avatar + Core Stack Eksternal)

**Asumsi Transparan Simulasi:**
- **Kurs Acuan (Asumsi Simulasi):** **`1 USD = Rp18.480`** (kurs tengah pasar acuan per 29 Desember 2026; dibulatkan ke ribuan terdekat; wajib mengikuti kurs transaksi bank saat pembayaran).
- **Kepadatan Ucapan Avatar:** konservatif **500 karakter per menit sesi** (~50% durasi percakapan aktif berbicara oleh avatar).
- **LiveKit Cloud:** skenario `100` dan `500` menit memakai tier **Build ($0/bln, maks 5 sesi serentak)**; skenario `2.000` menit wajib naik ke **Ship ($50/bln, mencakup 5.000 menit & 20 sesi serentak)**. Jika operasional `100–500` menit membutuhkan SLA atau `> 5` sesi serentak, tambahkan **+$50/bln (+Rp924.000/bln)**.
- **Deepgram:** dihitung tarif reguler **$0,0058/menit** (tanpa memotong kredit promo one-time $200 agar mencerminkan *run-rate* bulanan sebenarnya).
- **Biaya Tidak Termasuk dalam Angka SaaS di Bawah:** hosting server aplikasi Next.js + worker LiveKit Agent (VPS/Cloud internal), biaya operasional/token upstream LLM internal `sub2api`, serta PPN/pajak transaksi luar negeri.

#### C.1 Skenario Utama — Core Stack + **Azure AI Speech Standard S0 (`id-ID-ArdiNeural`)** *(Direkomendasikan untuk Produksi)*

| Skenario Pemakaian | Core Stack *(LiveKit + Deepgram + Azure S0)* | **SpatialReal** *(Starter $19 · 5 conc)* | **Simli (LiveKit)** *(Hobby $10 · 2 conc / Pro $49 · 10 conc)* | **MeshLite** *(Referensi Publik Creator $21 · 5 conc — `BLOCKED`)* | **bitHuman Cloud** *(Referensi Publik Creator $20 + $0,04/min · 3 conc — `BLOCKED`)* |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Ringan (100 menit/bln)**<br>*(~50.000 char TTS)* | $1,33<br>*(Rp25.000)* | **$20,33 / bln**<br>*(Rp376.000)* | **$11,33 / bln**<br>*(Rp209.000 — Hobby)* | $22,33 / bln *(ref)*<br>*(Rp413.000)* | $21,33 / bln *(ref)*<br>*(Rp394.000)* |
| **Menengah (500 menit/bln)**<br>*(~250.000 char TTS)* | $6,65<br>*(Rp123.000)* | **$25,65 / bln**<br>*(Rp474.000)* | **$16,65 / bln** *(Hobby, ≤2 conc)*<br>**$55,65 / bln** *(Pro, ≤10 conc)*<br>*(Rp308.000 / Rp1.028.000)* | $27,65 / bln *(ref)*<br>*(Rp511.000)* | $26,65 / bln *(ref)*<br>*(Rp492.000)* |
| **Tinggi (2.000 menit/bln)**<br>*(~1.000.000 char TTS · LiveKit Ship $50)* | $76,60<br>*(Rp1.416.000)* | **$95,60 / bln**<br>*(Rp1.767.000)* | **$96,60 / bln** *(Hobby + overage, ≤2 conc)*<br>**$125,60 / bln** *(Pro, ≤10 conc)*<br>*(Rp1.785.000 / Rp2.321.000)* | $97,60 / bln *(ref)*<br>*(Rp1.804.000)* | $156,60 / bln *(ref)*<br>*(Rp2.894.000 — incl. $60 top-up)* |

#### C.2 Skenario Alternatif — Core Stack + **ElevenLabs Paid (`eleven_flash_v2_5`, 0,5 kredit/char)**

| Skenario Pemakaian | Core Stack *(LiveKit + Deepgram + ElevenLabs)* | **SpatialReal** *(Starter $19)* | **Simli (LiveKit)** *(Hobby / Pro)* | **MeshLite** *(Referensi Publik — `BLOCKED`)* | **bitHuman Cloud** *(Referensi Publik — `BLOCKED`)* |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Ringan (100 menit/bln)**<br>*(25k kredit → Starter $6)* | $6,58<br>*(Rp122.000)* | **$25,58 / bln**<br>*(Rp473.000)* | **$16,58 / bln**<br>*(Rp306.000)* | $27,58 / bln *(ref)*<br>*(Rp510.000)* | $26,58 / bln *(ref)*<br>*(Rp491.000)* |
| **Menengah (500 menit/bln)**<br>*(125k kredit → Creator $22 + ~$1)* | $25,90<br>*(Rp479.000)* | **$44,90 / bln**<br>*(Rp830.000)* | **$35,90 / bln** *(Hobby)*<br>**$74,90 / bln** *(Pro)*<br>*(Rp663.000 / Rp1.384.000)* | $46,90 / bln *(ref)*<br>*(Rp867.000)* | $45,90 / bln *(ref)*<br>*(Rp848.000)* |
| **Tinggi (2.000 menit/bln)**<br>*(500k kredit → Pro $99 · LiveKit Ship $50)* | $160,60<br>*(Rp2.968.000)* | **$179,60 / bln**<br>*(Rp3.319.000)* | **$180,60 / bln** *(Hobby+ovg)*<br>**$209,60 / bln** *(Pro)*<br>*(Rp3.337.000 / Rp3.873.000)* | $181,60 / bln *(ref)*<br>*(Rp3.356.000)* | $240,60 / bln *(ref)*<br>*(Rp4.446.000)* |

> **Temuan Finansial Kunci:** Memilih **Azure AI Speech Standard S0 (`id-ID-ArdiNeural`)** dibanding ElevenLabs Pro menghemat **$84,00/bulan (≈ Rp1.552.000/bulan)** pada volume 2.000 menit/bulan, sekaligus langsung memberikan suara pria Indonesia native `Ardi` tanpa ketergantungan pada paket Pro ElevenLabs. Pada volume 100–500 menit dengan ≤ 2 pengguna serentak, **Simli Hobby** termurah; mulai 500–2.000 menit dengan kebutuhan 3–5 sesi serentak, **SpatialReal Starter ($19/bln)** paling efisien.

---

## 5. Table Matrix Perbandingan Berbobot Lengkap

### Aturan Metodologi & Eligibility (Wajib Transparan)
1. Bobot mengikuti Master Plan Seksi 8.3: **Biaya 25% · Mobile 20% · Visual/Lip-Sync 20% · Latensi/Interupsi 15% · Multibahasa 10% · Setup/Stabilitas 10% (Total 100%)**.
2. **Larangan Skor Fiktif:** Kandidat yang berstatus `BLOCKED` (**MeshLite** dan **bitHuman Cloud**) **tidak diberi skor buatan** (`0/5`, `1/5`, atau `5/5` palsu) pada kriteria kualitas live yang tidak pernah teruji. Keduanya dicatat eksplisit sebagai **"Tidak terukur — BLOCKED [alasan]"** dengan status **Tidak Eligible** pada peringkat akhir (denominator live `0%`), agar Head of IT tidak menyamakan kendala autentikasi/paket dengan kualitas visual yang buruk.
3. **Catatan Denominator:** Hanya **SpatialReal** dan **Simli** yang mencapai denominator **100% bobot terukur**, namun tetap membawa catatan batas bukti: SpatialReal memakai baseline historis `Eric`, sedangkan Simli menggabungkan ACC user `Eric` dengan QA teknis `Ardi` (subjektif `Ardi`/EN pending).

| Kriteria Evaluasi | Bobot | **SpatialReal** *(Eligible — Baseline Eric)* | **Simli (LiveKit)** *(Eligible — Eric ACC + Ardi QA)* | **MeshLite** *(Ineligible — BLOCKED Render)* | **bitHuman Cloud** *(Ineligible — BLOCKED Plan)* | Catatan Perbandingan Berbasis Data Uji |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **1. Efisiensi Harga API & Skalabilitas** | **25%** | **4,5 / 5** | **4,5 / 5** | *Referensi publik only*<br>*(Flat $21/bln · 5 conc — BLOCKED)* | *Referensi publik only*<br>*(Creator $20 + $0,04/min — BLOCKED)* | **Simli** paling hemat di 100–500 menit (`$10/bln` Hobby, 2 conc); **SpatialReal** paling kuat di 500–2.000 menit dengan 5 conc (`$19/bln` = 2.200 menit, `~$0,0086/menit`). MeshLite menarik secara teoritis (unlimited), bitHuman Cloud paling mahal per menit (`~$0,04/menit`). |
| **2. Performa & UX Mobile (Staf & Klien)** | **20%** | **4,0 / 5** | **4,0 / 5** | Setup UI PASS (`390×844`, `0 overflow`) · **Live: Tidak terukur — BLOCKED (iframe403/AVATAR_TIMEOUT; authPASS)** | Setup & Error UI PASS (`390×844`, `0 overflow`) · **Live: Tidak terukur — BLOCKED (HTTP 403 `PLAN_REQUIRED`)** | Keempat kandidat lulus layout Dual Design `390×844` (`stage 63%`, tombol `≥ 48×48px`, `0 overflow`). **SpatialReal** hemat bandwidth di mobile (10–20 KB/s) tetapi membebani GPU WebGL lokal (cold load 7,2s); **Simli** nol beban GPU HP tetapi butuh bandwidth video WebRTC stabil & sempat turun ke `512px` pada 1 run mobile cloud. |
| **3. Kualitas Visual, Ekspresi & Lip-Sync** | **20%** | **4,5 / 5** | **4,0 / 5** | **Tidak terukur — BLOCKED (iframe403/AVATAR_TIMEOUT; authPASS)** | **Tidak terukur — BLOCKED (HTTP 403 `PLAN_REQUIRED`)** | **SpatialReal** tajam on-device & sinkron (`2,431s/2,431s`, `max_gap 20 ms`, lolos uji suara user). **Simli** tajam native `768×768` & audio `Eric` di-ACC user; pada QA `Ardi`, `loss 0 / jitter 2 ms`, namun playback `62,66s` vs source `70,69s` & acceptance subjektif `Ardi` masih pending. |
| **4. Latensi Respons & Interupsi (Barge-in)** | **15%** | **4,5 / 5** | **3,5 / 5** | **Tidak terukur — BLOCKED (iframe403/AVATAR_TIMEOUT; authPASS)** | **Tidak terukur — BLOCKED (Cloud403PLAN_REQUIRED pada retest30Desember)** | **SpatialReal** unggul di inisialisasi cepat (`Load 1,37–2,42s` warm, `Join 540–663 ms`) tanpa antrean cloud video. **Simli** memiliki bukti interupsi terbaik (`0,256–0,263s` clear→interrupted), namun spin-up video cloud `4,95–11,21s` lebih lambat dan fase riset Edge `Ardi` memicu `TTFA 42,979s` (bottleneck TTS riset). |
| **5. Akurasi Multibahasa (ID/EN/Asing)** | **10%** | **3,5 / 5** | **3,5 / 5** | **Tidak terukur — BLOCKED (Pipeline shared Ardi belum teruji live)** | **Tidak terukur — BLOCKED (Pipeline shared Ardi belum teruji live)** | STT `nova-3 multi` + LLM `gpt-6-luna` akurat ID & EN (teruji termasuk pertanyaan WNA pada Simli). Skor kedua kandidat ditahan di `3,5` karena `Eric` beraksen English untuk Bahasa Indonesia, sedangkan `Ardi` pada Simli belum lulus uji dengar subjektif ID/EN. Keduanya diproyeksikan naik ke `≥ 4,5` setelah migrasi ke Azure AI Speech resmi. |
| **6. Kemudahan Setup, Stabilitas & Maintenance** | **10%** | **4,0 / 5** | **4,0 / 5** | Integrasi lokal PASS (6Py+7Bun), authPASS696ms; **RenderBLOCKEDiframe403** | Integrasi lokal PASS (20Py+5Bun); **CloudPLAN_REQUIRED dikonfirmasi ulang30Desember** | **Simli** paling bersih di frontend (murni `livekit-client` tanpa SDK khusus browser), butuh hardening explicit VAD & `resume_false_interruption=False`. **SpatialReal** stabil di plugin & Web SDK setelah konfigurasi ESM `next.config.mjs` & `forkserver` pickling. |
| **TOTAL SKOR BERBOBOT (Maks. 5,00)** | **100%** | **4,25 / 5,00** *(Denominator 100% — Baseline Eric)* | **4,00 / 5,00** *(Denominator 100% — Eric ACC + Ardi QA)* | **TIDAK ELIGIBLE** *(0% bobot live terverifikasi · BLOCKED Render)* | **TIDAK ELIGIBLE** *(0% bobot live terverifikasi · BLOCKED Plan)* | **Keputusan Sementara Bersyarat:** Shortlist #1 **SpatialReal (`4,25`)** & Shortlist #2 **Simli (`4,00`)** — wajib uji seragam dengan **Azure AI Speech `id-ID-ArdiNeural`** sebelum finalisasi PO. |

**Rincian Perhitungan Skor Berbobot (Terverifikasi):**
- **SpatialReal:** `(4,5×0,25) + (4,0×0,20) + (4,5×0,20) + (4,5×0,15) + (3,5×0,10) + (4,0×0,10) = 1,125 + 0,800 + 0,900 + 0,675 + 0,350 + 0,400 =` **`4,25 / 5,00`**
- **Simli (LiveKit):** `(4,5×0,25) + (4,0×0,20) + (4,0×0,20) + (3,5×0,15) + (3,5×0,10) + (4,0×0,10) = 1,125 + 0,800 + 0,800 + 0,525 + 0,350 + 0,400 =` **`4,00 / 5,00`**
- **MeshLite & bitHuman Cloud:** **Tidak dihitung** *(kualitas live tidak terukur karena blocker eksternal — tidak dikonversi ke angka `0` maupun `1`)*.

---

## 6. Kelebihan, Kekurangan, Risiko Teknis & Kecocokan Use Case

| Kandidat | Kelebihan Utama (Pros) | Kekurangan & Kendala Nyata (Cons) | Risiko Teknis & Operasional | Kecocokan Use Case Easy Rent Bali |
| :--- | :--- | :--- | :--- | :--- |
| **1. SpatialReal** | • Render 3D *on-device* sangat responsif (`Load 1,37–2,42s` warm, `Join ~540–660 ms`).<br>• Bandwidth super hemat (10–20 KB/s motion stream), sangat cocok jaringan seluler Bali yang fluktuatif.<br>• Paket Starter **$19/bln** mencakup **2.200 menit** + **5 sesi serentak** (`~$0,0086/menit`).<br>• Audio 24 kHz PCM mulus & teruji live user. | • Cold load awal bisa mencapai `7,2s` saat mengunduh aset model/WASM.<br>• Membebani GPU/WebGL perangkat klien.<br>• Membutuhkan bundling `@spatialreal/web-sdk` + config ESM khusus di Next.js.<br>• Belum diuji ulang dengan TTS Bahasa Indonesia native (`Ardi`). | Performa FPS dan konsumsi baterai pada HP Android kelas menengah/bawah staf lapangan perlu diverifikasi langsung; belum ada uji *barge-in* terinstrumentasi pada jawaban 60+ detik. | **Sangat cocok sebagai pilihan utama jangka menengah–panjang** (website publik & aplikasi staf dengan 500–2.000+ menit/bln dan banyak sesi serentak di koneksi 4G/seluler). |
| **2. Simli (LiveKit)** | • Biaya masuk termurah (**Hobby $10/bln** = 1.000 menit) untuk tahap pilot.<br>• Render avatar di cloud WebRTC; HP tetap memakai CPU/GPU untuk decode/playback video.<br>• Video `768×768` tajam (`VideoQuality.HIGH`), frontend murni `livekit-client`.<br>• Teruji paling ketat: audio panjang `60–76s`, interupsi tombol `0,26s`, *spoken barge-in* `0,256s`, 1-klik `lk.chat`, dan **ACC kelancaran audio user (`Eric`)**. | • Spin-up awal video cloud `4,95–11,21s` terasa lebih lambat dari SpatialReal.<br>• Paket Hobby hanya 2 sesi serentak (naik ke Pro $49/bln untuk 10 sesi).<br>• Pada 1 run mobile cloud resolusi turun ke `512px`.<br>• Fase riset Edge `Ardi` memicu `TTFA 42,979s` (wajib ganti ke Azure Speech S0). | Output data-stream tidak mendukung *pause/resume* sehingga `resume_false_interruption` wajib `False`; sangat bergantung kestabilan jaringan video WebRTC klien; uji subjektif `Ardi` & EN belum tuntas. | **Sangat cocok untuk pilot cepat berbiaya rendah (100–500 menit/bln)** dan skenario perangkat HP beragam/low-end di lingkungan Wi-Fi hotel/kantor/bandara. |
| **3. MeshLite** | Referensi harga flat-rate pada tabel pricing29Desember; plugin resmi0.4.0; auth pulih696ms; localchecks6Python+7BunPASS. | Render tetapBLOCKED: dokumeniframe403 pada QA, AVATAR_TIMEOUT; user juga gagal tampil. Kualitas wajah/audio/lipsync belum terukur. | Penyebab penolakan dokumen browser belum pasti; kuota belum terbukti. Tidak merekomendasikanGoLive sebelum render/voice teruji. | Tetap dicatat sebagai kandidatcomparison; evaluasi live hanya dibuka kembali bilaHeadITmemerlukan, tanpa keharusan rotasikey/pembelian saat penugasan ini. |
| **4. bitHuman Cloud (Kadek)** | • Mendukung karakter **kartun 3D `Kadek` (`expression-2`)** yang sesuai identitas visual Easy Rent Bali tanpa file `.imx`.<br>• Keamanan integrasi sudah sangat matang: *scoped runtime token* server-bound (`mint`), 20 tes Python + 5 tes Bun lulus; retest browser aktual30Desember tetap PLAN_REQUIRED.<br>• Menawarkan opsi *self-host* / *on-device* (~$0,02/menit *speaking-only*) selain Cloud. | • **`BLOCKED` eksternal:** Cloud render ditolak **`HTTP 403 PLAN_REQUIRED`** (wajib paket **Creator $20/bln**, 3 serentak) ; timeout mint20s adalah temuan historis29Desember, sedangkan retest30Desember mencapai mint200 lalu Cloud403PLAN_REQUIRED.<br>• Host default SDK (`auth.api.bithuman.ai`) mengalami `HTTP 522`, sehingga harus di-pin ke `api.bithuman.ai`.<br>• Tarif Cloud termahal (**~$0,04/menit** termasuk idle → **$80/bln** avatar-only di 2.000 menit). | Risiko biaya Cloud membengkak jika banyak sesi idle; ketidaksinkronan host default SDK vs dokumentasi + insiden mint timeout `20s` menandakan risiko stabilitas upstream yang perlu diverifikasi langsung setelah akun Creator aktif. | **Hanya relevan bila keputusan branding mewajibkan karakter kartun 3D `Kadek` ekspresif** (dengan persetujuan anggaran Creator/Cloud atau investasi server *self-host* `.imx`). |

---

## 7. Lampiran Bukti Visual (Desktop & Mobile), Sumber Git & Rekaman Lokal

### 7.1 Inventaris 8 Screenshot Resmi (Terverifikasi SHA256 — `docs/handoff/live-avatar-evidence.json`)

Seluruh 8 tangkapan layar berikut diambil dari **viewport asli** (`1440×900` untuk Desktop dan `390×844` untuk Mobile — **0% hasil crop dari Desktop**). Setiap caption di bawah menyatakan state aktual pada gambar secara jujur:

| Kandidat | File Desktop (`1440×900`) | File Mobile (`390×844`) | State Aktual yang Terlihat pada Gambar | Batas Klaim Visual (Wajib Diperhatikan) |
| :--- | :--- | :--- | :--- | :--- |
| **1. SpatialReal** | `artifacts/screenshots/spatialreal-desktop.png` | `artifacts/screenshots/spatialreal-mobile.png` | **`READY` / Siap mulai** — Avatar 3D realistis ter-render *on-device* (`Load 7.215 ms` desktop cold; `Load 1.367 ms` mobile warm); UI Dual Design utuh, `0 overflow`. | **Bukan screenshot sesi `LIVE`.** Bukti percakapan suara live berasal dari uji mobile user (`Load 2.423 ms · Join 663 ms`) & probe audio Python (`2,431s/2,431s`). |
| **2. Simli (LiveKit)** | `artifacts/screenshots/simli-desktop.png` | `artifacts/screenshots/simli-mobile.png` | **`LIVE` / `Speaking` (Historis Era `Eric`)** — Avatar Simli `768×768` aktif berbicara (`Join 246 ms · Video 10.584 ms`), transkrip greeting + Q1 Avanza (`lk.chat`, `Mic bisu`), footer `ElevenLabs eleven_flash_v2_5`. | **Bukti visual historis era ElevenLabs `Eric`**, bukan screenshot revisi Edge TTS `Ardi` terbaru (`4594315`). |
| **3. MeshLite** | `artifacts/screenshots/meshlite-desktop.png` | `artifacts/screenshots/meshlite-mobile.png` | Screenshot setup/READY historis1440×900/390×844; user retest360×800 pada30Desember menunjukkanERROR setelahjoin450ms. | Bukan buktiLIVE. Auth sudah pulih, tetapi render403/AVATAR_TIMEOUT masihBLOCKED; kuota belum terkonfirmasi. Jangan memakai screenshot Console mentah berisi identitas sesi/token. |
| **4. bitHuman Cloud** | `artifacts/screenshots/bithuman-desktop.png` | `artifacts/screenshots/bithuman-mobile.png` | **Setup / `READY`** — Stage *"bitHuman LiveKit Siap Terhubung"* (header `Kadek · bitHuman LiveKit`), Dual Design `1440×900` & `390×844` (`0 overflow`), footer `Edge TTS id-ID-ArdiNeural`. | **Bukan bukti LIVE avatar.** Render Cloud `BLOCKED` oleh `HTTP 403 PLAN_REQUIRED` (Creator) & mint timeout `20s`. |

### 7.2 Referensi Branch Git, Dokumen QA & Rekaman Lokal

| Kandidat | Branch Git (Plug-and-Play `npm run dev`) | Commit Basis Terpublikasi (`origin`) | Dokumen QA Teknis (`git show <commit>:<path>`) | Rekaman Lokal (Gitignored) |
| :--- | :--- | :--- | :--- | :--- |
| **1. SpatialReal** | `feat/livekit-1-spatialreal` | `32e14816128bdebeb500c6a9f277b01815f9f34a` | Tercatat lengkap di `artifacts/jurnal_progres_evaluasi.md` (Entri 1–3) | Uji suara live dilakukan langsung oleh user di localhost mobile |
| **2. Simli (LiveKit)** | `feat/livekit-2-simli` | `45943152ea339d0c042a30982311e7379f5fa1eb` | `docs/qa/simli-audio-continuity.md` & `docs/qa/edge-tts-research.md` | `artifacts/recordings/simli-audio/` (`candidate-fixed-short-browser.wav`, `candidate-luna-mobile-browser.wav`, `candidate-spoken-barge-browser.wav`, `edge-ardi-prefetch-luna-browser.wav`, `edge-ardi-prefetch-fixed-short-barge-browser.wav` + timing JSON/events) |
| **3. MeshLite** | `feat/livekit-3-meshlite` | `7729d8548f37323468e3fd6f13bebd516d051040` (kode); `780085ead1d63ec2b1a12b41935dc2bb3731e4b2` (disposisi) | `docs/qa/meshlite-livekit.md` & `docs/qa/meshlite-comparison-disposition.md` | Tidak ada rekamanliveface; video demo lama menampilkan kegagalan historis, bukan hasil auth terkini. |
| **4. bitHuman Cloud** | `feat/livekit-4-bithuman` | `76a14edc405dc58f09ae78faa8b4871fa9a0429d` (perbaikan transport; retest30Desember memakai kode ini) | `docs/qa/bithuman-livekit.md` & `docs/qa/edge-tts-research.md` | Tidak ada rekaman Cloud live; retest30Desember tetapPLAN_REQUIRED, tanpa auth timeout pada browser QA |

> **Arsip Referensi Lama (Terpisah — Tidak Dicampur):** Dokumen PDF/HTML benchmark gelombang awal (`artifacts/reports/easy-rent-ai-live-avatar-matrix-head-it.pdf` dan `pdf_documentation/finalwithgambar/real_final/easy-rent-ai-live-avatar-matrix-head-it.pdf`) mengevaluasi kandidat lama (**Anam, bitHuman embed, Simli Studio, Protoface**) dan dipertahankan sebagai arsip historis terpisah, tidak digunakan sebagai data evaluasi final LiveKit ini.

---

## 8. Rekomendasi Action Plan Go-Live

Setelah Head of IT meninjau laporan ini, langkah eksekusi yang direkomendasikan agar Easy Rent Bali dapat *Go-Live* secara aman, terukur, dan hemat biaya:

1. **Keputusan Manajemen #1 — Pilih Jalur Shortlist & TTS Produksi (Hari 1):**
   - Setujui migrasi TTS dari riset `edge-tts` ke **Microsoft Azure AI Speech resmi (`id-ID-ArdiNeural`)** (uji awal gratis via Free F0 `500.000 karakter/bln`, lalu Standard S0 `$15/1 juta karakter` untuk SLA produksi).
   - Tentukan prioritas pilot antara **SpatialReal Starter ($19/bln, 5 sesi serentak)** untuk efisiensi jangka menengah & bandwidth seluler, atau **Simli Hobby ($10/bln, 2 sesi serentak)** untuk pilot berbiaya paling rendah & nol beban GPU HP.
   - *(Opsional — hanya jika diinginkan)*: kirim ringkasan tiket Support ke MeshLite (tanpa secret, draf tersedia di `docs/qa/meshlite-livekit.md`) atau setujui uji 1 bulan bitHuman Creator ($20/bln) bila karakter kartun `Kadek` menjadi syarat mutlak.
2. **Validasi Final *Apple-to-Apple* pada Shortlist Terpilih (Hari 2–3):**
   - Pasang plugin resmi Azure AI Speech (`id-ID-ArdiNeural`) pada **SpatialReal** dan **Simli**, lalu uji ulang 3 pertanyaan wajib Easy Rent Bali (ID + EN + *barge-in* fisik) menggunakan mikrofon/speaker perangkat asli (Laptop + HP Android kelas menengah + iPhone).
   - Ukur TTFA produksi (target `< 2–3 detik` tanpa *prefetch* Edge), konsumsi baterai/FPS WebGL SpatialReal di HP lapangan, serta simpan screenshot `LIVE` terbaru dan rekaman video demo final.
3. **Kustomisasi Brand & Pengetahuan Easy Rent Bali (Minggu 1–2):**
   - Ganti seluruh harga *placeholder* di `agent/knowledge.py` dengan katalog armada, tarif musiman, syarat lepas kunci/WNA, dan kebijakan pengantaran Bandara Ngurah Rai resmi Easy Rent Bali (atau sambungkan ke API katalog internal).
   - Buat *custom avatar* berseragam/nuansa Easy Rent Bali sesuai kuota paket terpilih dan tambahkan kontrol bahasa eksplisit bila dibutuhkan pelanggan wisata (EN/ID/CN/JP/KR).
4. **Production Hardening, Deployment & Monitoring Biaya (Minggu 2–3):**
   - Deploy Next.js frontend + worker Python LiveKit Agent (`systemd` / Docker pada VPS/Cloud internal atau LiveKit Cloud Agents), aktifkan batas durasi sesi maksimum (`max_session_length` / `max_idle_time`) dan peringatan penggunaan kuota (*budget alert*) agar tidak terjadi lonjakan tagihan.
   - Pastikan seluruh rahasia produksi hanya disimpan di *secret manager* server, audit *room cleanup* otomatis pasca sesi selesai, dan jalankan *pilot rollout* terbatas ke staf operasional sebelum dibuka penuh ke pelanggan publik.

---

### Daftar Sumber Pricing & Dokumentasi Resmi (Diperiksa 29 Desember 2026)
- SpatialReal: `https://spatialreal.ai` · `https://docs.spatialreal.ai/avatar-integration/livekit/overview`
- Simli: `https://simli.com` · `https://docs.simli.com`
- MeshLite: `https://meshlite.io` · `https://meshlite.io/docs#livekit`
- bitHuman: `https://bithuman.ai` · `https://docs.bithuman.ai/platforms/livekit/cloud-avatar` · `https://docs.bithuman.ai/api/authentication`
- LiveKit Cloud: `https://livekit.io/pricing`
- Deepgram: `https://deepgram.com/pricing`
- Microsoft Azure AI Speech: `https://azure.microsoft.com/en-us/pricing/details/cognitive-services/speech-services/`
- ElevenLabs: `https://elevenlabs.io/pricing`

## 9. Riwayat pembaruan teknis untuk ekspor PDF berikutnya

- SnapshotPDF/HTML29Desember masih dipertahankan; belum diekspor ulang pada pembaruan30Desember. Pricing/simulasi biaya belum diverifikasi ulang. Antigravity tetap pemilik pembuatanPDF.
- MeshLite:401KEY_INVALID historis teratasi pada30Desember setelah publishableTest yang terdaftar diselaraskan, secret tetap. Auth696ms PASS; render QAiframe403/AVATAR_TIMEOUT dan usermobileERROR masihBLOCKED. Dugaan kuota belum dibuktikan.
- bitHuman30Desember: keyvalid, accountactive/Free, scopedmint200, SDKCloud403PLAN_REQUIRED. Pemilihanrute/mint berhasil, tidak ada voice/face. Tidak membeli paket atau mengganti key/provider.
- Referensi: `docs/qa/meshlite-comparison-disposition.md`, `docs/qa/bithuman-livekit.md`, dan jurnal lokal. Tabel/rendercaption pada PDF baru wajib memakai data terbaru; jangan menyebut4/4voicePASS atau memberi skor kualitas yang belum diuji.
