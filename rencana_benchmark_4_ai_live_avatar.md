# Benchmark 4 AI Live Avatar — Easy Rent Bali

## Tujuan dan batas

Sandbox ini membandingkan empat kandidat avatar suara dalam satu aplikasi lokal. Semua kandidat memakai skenario rental Easy Rent yang sama. Ini eksperimen development lokal, tidak terhubung ke database atau website produksi, dan tidak di-deploy.

**Progres implementasi: 3/4.** Anam AI dan bitHuman Kadek tetap tersedia; adapter dan renderer Simli Realistic Male kini menjadi kandidat aktif. Hedra masih pending. Progres ini menghitung integrasi kandidat, bukan berarti penerimaan live Simli telah lolos. Koneksi model custom `EasyRent Luna` di Anam Lab dan token route Anam pernah berhasil; uji audio/WebRTC Anam penuh di browser tetap perlu dilakukan manual.

## Matriks kandidat

| # | Kandidat | Visual | Status | Catatan |
|---|---|---|---|---|
| 1 | Anam AI | Realistis, perempuan | Done / standby | SDK resmi dipertahankan. Aktifkan melalui guard untuk melanjutkan uji browser. |
| 2 | bitHuman — Kadek, Expression 2 | Kartun 3D, cowok | Done — standby | Embed token resmi dan widget lokal. Transcript dan status mic lintas-origin tidak tersedia di parent. Live browser acceptance belum stabil. |
| 3 | Simli — Realistic Male (Lukas) | Realistis, cowok | Active — 3/4; Luna text terintegrasi, suara pending | Renderer LiveKit dan token server tersedia. Luna memakai Responses API server-side; mikrofon tidak diteruskan ke avatar. TTS/STT belum tersedia. |
| 4 | Hedra | Kartun 3D, cewek | Pending — 4/4 | Belum ada adapter atau kredensial yang disiapkan. |

LemonSlice tidak dipilih karena akses uji API gratis tidak tersedia untuk eksperimen ini dan penggunaan berbayar perlu dinilai terpisah. D-ID dilewati karena pendekatan animasi generasi lama kurang sesuai untuk benchmark percakapan live duplex.

## Integrasi bitHuman yang diverifikasi

Dokumentasi resmi bitHuman mendeskripsikan `POST https://api.bithuman.ai/v1/embed-tokens/request`, dengan header `api-secret` dan body `agent_id`, `fingerprint`, serta model opsional `expression-2`. Respons token dan SID dipakai di embed resmi `https://www.bithuman.ai/embed/{agent-code}?token=...`.

Endpoint `https://api.bithuman.ai/v1/agent/{code}` adalah endpoint konfigurasi agent, bukan pembuat sesi. Route tersebut sengaja tidak dipanggil oleh aplikasi karena POST dapat mengubah konfigurasi Kadek. `BITHUMAN_API_KEY` hanya dibaca route server.

Embed berjalan pada origin bitHuman. Tanpa dukungan integrasi tambahan dari provider, halaman induk tidak dapat membaca transcript atau mendeteksi status listening/speaking dan tidak dapat mengubah mute state embed. Tombol pertanyaan menyalin teks agar pengguna dapat mengucapkan atau menempelkannya di embed. Menutup/unmount menghapus iframe untuk mengakhiri koneksi browser.

## Guard dan routing

- `ACTIVE_AVATAR_PROVIDER` memilih satu provider untuk sesi baru.
- `PROVIDER_<NAME>_ENABLED=true` dan kredensial terisi diwajibkan bersamaan.
- `GET /api/avatar/providers` hanya mengembalikan metadata/status publik, tanpa secret.
- `POST /api/avatar/session` menerapkan guard lalu merutekan ke adapter aktif.
- `POST /api/anam/session-token` tetap ada, tetapi membalas `403 PROVIDER_DISABLED` ketika Anam tidak aktif tanpa memanggil API Anam.

## Skenario QA seragam

1. Ukur waktu klik sampai avatar tampil dan sapaan pertama selesai.
2. Tanyakan harga Avanza lepas kunci; cek akurasi dan bahasa.
3. Tanyakan syarat rental; cek alur dan ketepatan jawaban terhadap knowledge base.
4. Interupsi dengan pertanyaan antar ke Bandara Ngurah Rai; catat perilaku barge-in.
5. Catat waktu respons, kualitas visual/lip-sync, kegagalan, serta biaya aktual dari sumber resmi.

Untuk bitHuman, transcript/status suara di parent tidak tersedia; catatan QA harus dilakukan manual dari embed. Jangan menganggap status embed `load` membuktikan koneksi mic sukses. Untuk Simli, ukur click-to-first-frame dari UI, stabilitas streaming, dan akurasi jawaban teks Luna. Lip-sync suara asisten menunggu TTS. Event SDK `speaking` hanya mencerminkan state streaming avatar; tanpa STT/LLM/TTS, itu bukan bukti bahwa AI memahami atau menjawab pelanggan.

## Scorecard

| Kriteria (skala 1–5) | Anam | bitHuman | Simli | Hedra |
|---|---:|---:|---:|---:|
| Kualitas visual | _/5 | _/5 | _/5 | _/5 |
| Lip-sync Bahasa Indonesia | _/5 | _/5 | _/5 | _/5 |
| Latensi | _/5 | _/5 | _/5 | _/5 |
| Interupsi / duplex | _/5 | _/5 | _/5 | _/5 |
| Biaya aktual | _/5 | _/5 | _/5 | _/5 |
| Kemudahan integrasi | _/5 | _/5 | _/5 | _/5 |
| Total | _/30 | _/30 | _/30 | _/30 |

Harga vendor perlu diverifikasi saat kandidat dijalankan; nilai estimasi lama tidak dipakai sebagai fakta benchmark. Semua kandidat tetap dipisahkan melalui registry/adapter agar penambahan provider tidak menghapus konfigurasi sebelumnya. Simli tidak menerima skor kualitas sampai wajah berhasil dirender dan skenario yang relevan selesai di browser.

## Hasil uji lokal bitHuman (2026-12-22)

- Halaman sandbox terbuka dengan HTTP 200 pada `http://127.0.0.1:3002`.
- Satu `POST /api/avatar/session` berhasil mengembalikan HTTP 200 dan payload sesi valid. Nilai token/SID tidak dicatat dan embed tidak dibuka pada request ini.
- Pada percobaan browser sesudahnya, request sesi timeout dan UI menampilkan error koneksi. Iframe Kadek tidak termuat; izin mikrofon tidak diminta dan percakapan suara, lip-sync, interupsi maupun cleanup koneksi live belum dapat dinilai.
- Panel ditutup, browser QA ditutup, dan dev server yang dimulai untuk tes dihentikan. Port 3000 sedang occupied namun tidak dapat dijangkau dari proses ini, jadi smoke memakai port 3002.
- Kesimpulan: token API pernah berhasil, tetapi sesi avatar suara live belum terverifikasi karena akses ke endpoint provider tidak stabil dari host uji.

## Riwayat hasil kandidat Simli (Progres 3/4, 2026-12-22; lihat pembaruan terbaru di bawah)

### PASS

- `simli-client@3.2.0` terpasang dan deklarasi export/method/event resmi dibaca dari `node_modules/simli-client/dist/index.d.ts`, `client.d.ts`, dan `events.d.ts` sebelum integrasi.
- Sumber mengimplementasikan guard `ACTIVE_AVATAR_PROVIDER=simli` + `PROVIDER_SIMLI_ENABLED=true` + `SIMLI_API_KEY` + face ID, server-side Compose token, LiveKit renderer modular, mute track, dan cleanup `stop()`/media tracks saat tutup/unmount. `SIMLI_FACE_ID` adalah nama canonical; `FACE_ID_SIMLI` didukung sebagai alias untuk env lokal yang sudah ada.
- Scope tetap local-only; API key hanya dipakai server route. Browser menerima session token ephemeral dan konfigurasi ICE yang diperlukan untuk WebRTC.
- `bun run lint`, `bun x tsc --noEmit`, dan `bun run build` berhasil pada source progres 3/4.
- Live smoke terbaru: `GET /` HTTP 200; `GET /api/avatar/providers` HTTP 200 dengan empat kandidat dan Simli `enabled=true`, `ready=true`; `POST /api/avatar/session` HTTP 200 dengan session token untuk LiveKit. Token tidak dicatat.
- Satu request browser ke route sesi tercatat berhenti pada batas upstream lama 12 detik (`HTTP 502`). Batas upstream kini 30 detik; timeout yang tetap terjadi dikembalikan sebagai `504 PROVIDER_TIMEOUT`. Uji ulang setelah insiden menghasilkan HTTP 200.
- Browser menunjukkan frame avatar berhasil tampil pada satu sesi setelah sekitar 19,5 detik, tetapi sesi berikutnya gagal dengan `FAILED: Connection Timed Out` di `simli.start()`. Renderer kini memakai transport LiveKit resmi (tanpa pengambilan ICE P2P); level log SDK diturunkan agar error tidak menampilkan token/ID sesi di overlay Next.js. Waktu frame dan stabilitas perlu diuji ulang.
- Setelah frame tampil, browser masih melaporkan `Invalid State, WS Connection 2/3`. Source SDK menunjukkan callback `AudioWorklet` mengirim audio ke signaling WebSocket tanpa guard `readyState`; guard adapter kini membuang chunk setelah socket tidak lagi `OPEN`. Lint dan TypeScript lolos; QA browser untuk siklus sesi setelah guard masih pending.
- Laporan terbaru: avatar melakukan lip-sync tetapi audio suara avatar tidak terdengar. Renderer kini memaksa elemen audio remote `muted=false`, `volume=1`, dan memanggil `play()` saat event `start`; jika autoplay ditolak, tombol `Aktifkan suara avatar` muncul. Lint, TypeScript, build, dan session API lolos; hasil audio browser setelah patch masih perlu dikonfirmasi.

### BLOCKED / NOT TESTED

- Browser QA membuka panel Simli tetapi `getUserMedia` ditolak dengan `Permission denied`. Karena audio track tidak tersedia, sesi WebRTC/avatar tidak dimulai dan frame pertama tidak tampil.
- Kualitas visual, lip-sync, stabilitas stream, click-to-first-frame, dan audio interaction belum diuji. Tidak ada skor kualitas atau angka latensi yang diklaim.
- Integrasi saat ini hanya meneruskan audio mikrofon untuk lip-sync avatar. STT, LLM, dan TTS percakapan dua arah belum terhubung; pertanyaan pelanggan, jawaban AI, transcript, dan barge-in **NOT TESTED / belum didukung oleh integrasi ini**.
- Runtime WebRTC belum terverifikasi karena browser QA terakhir menolak izin microphone. Pada QA awal, allowlist browser juga menonaktifkan `RTCPeerConnection`; SDK import sudah dibuat lazy agar batasan harness itu tidak merusak homepage.

### FAIL

- Tidak ada kegagalan pada request token/ICE; kedua endpoint berhasil. Penolakan permission browser dicatat sebagai BLOCKED, bukan FAIL pada layanan Simli.

### Koreksi akar masalah suara Simli (2026-12-23)

**FAIL sebelumnya:** audio mikrofon pelanggan dikirim langsung ke renderer Simli sehingga avatar menirukan suara pelanggan. Perubahan autoplay tidak memperbaiki sumber audio tersebut. **Perbaikan:** capture dan forwarding mikrofon di jalur Simli dihapus; panel menampilkan preview dan status percakapan belum terhubung. **BLOCKED:** jawaban AI, suara asisten, transcript, dan duplex memerlukan endpoint percakapan beserta akses resmi; konfigurasi yang tersedia hanya menyediakan token avatar Simli. Belum ada klaim percakapan berhasil.

### Integrasi Luna dan batas audio (2026-12-23)

**PASS gateway:** request runtime Bun ke `/v1/models` dan `/v1/responses` menghasilkan HTTP 200; model `gpt-6-luna` tersedia. Python ditolak Cloudflare 403 / 1010, tetapi jalur runtime Bun berhasil. Konfigurasi endpoint/model/key hanya disimpan lokal; template tidak mengandung secret.

**IMPLEMENTED:** route lokal `POST /api/avatar/chat` memakai prompt pengetahuan rental dan Responses API Luna. Panel mendukung pertanyaan teks, chip yang benar-benar mengirim pertanyaan, transcript, status menunggu/error, dan abort saat tutup.

**BLOCKED audio:** `/v1/audio/speech` mengembalikan HTTP 404. Belum ada API TTS/STT terverifikasi; tidak mengklaim avatar memiliki suara jawaban AI atau duplex. Mikrofon pelanggan tidak dikirim ke renderer sebagai suara asisten.

**PASS QA teks:** lint, TypeScript, build; HTTP chat lokal 200 dengan jawaban, input invalid 400, origin lain 403. Browser mengklik chip Avanza dan menampilkan transcript user/Luna dengan tarif bertanda placeholder. Satu sesi QA menampilkan frame avatar, UI mencatat sekitar 3,2 detik; ini satu pengamatan, bukan rata-rata benchmark. Browser QA ditutup; server lokal tetap tersedia untuk uji manual.

### Integrasi agent Studio tersimpan (2026-12-23)

Mode `SIMLI_SESSION_MODE=studio` memakai agent Lukas dari Studio (agent ID dari URL editor, bukan Face ID). Read-only GET agent berhasil: bahasa `id`, model label `gpt-6-luna`, voice ElevenLabs. Mint token Auto berhasil dan signaling menerima event `session` dengan ICE. API key server-only; token dibatasi 120 detik dan localhost. Mikrofon dihubungkan ke agent percakapan melalui renegosiasi mic-offer, bukan input lip-sync mentah.

**Identitas model:** agent Studio tersimpan ber-provider `openai` tanpa custom endpoint. Label model sama tidak membuktikan gateway Luna perusahaan dipakai. Jalur teks cadangan tetap memakai gateway perusahaan. Prompt/harga lokal tidak otomatis mengubah prompt Studio; pengujian suara mengikuti prompt yang disimpan pengguna.

**Risiko kompatibilitas:** jalur Auto deprecated di dokumentasi resmi tetapi masih dipakai Studio; adapter diisolasi dan dipakai hanya untuk benchmark localhost ini. Protokol diverifikasi dari source frontend publik Studio dan dokumentasi token resmi.

**PASS Studio voice localhost QA:** lint/typecheck/build; session API HTTP 200; browser dengan mikrofon sintetis menampilkan Lukas 768×768, satu track audio remote terpasang dan diputar (readyState 4), caption sapaan Indonesia diterima. Mute mengubah kontrol ke Unmute tanpa menghentikan audio remote. Close menghapus dialog serta srcObject video/audio. Browser QA ditutup. **NOT TESTED:** kualitas speaker fisik, pertanyaan suara natural, interupsi dan duplex.
