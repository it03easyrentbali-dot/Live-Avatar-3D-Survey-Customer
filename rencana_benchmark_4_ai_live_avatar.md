# Benchmark 4 AI Live Avatar — Easy Rent Bali

## Tujuan dan batas

Sandbox ini membandingkan empat kandidat avatar suara dalam satu aplikasi lokal. Semua kandidat memakai skenario rental Easy Rent yang sama. Ini eksperimen development lokal, tidak terhubung ke database atau website produksi, dan tidak di-deploy.

**Cakupan evaluasi: 4/4; penerimaan live terpisah.** Anam AI, bitHuman Kadek, dan Simli Lukas dipertahankan. Beyond Presence menjadi kandidat live keempat. Hedra dipindahkan ke catatan assessment video asinkron terpisah; tidak dihitung sebagai kandidat live. Progres 4/4 berarti kandidat tercakup, bukan bahwa seluruh penerimaan live lulus.

## Matriks kandidat

| # | Kandidat | Visual | Status | Catatan |
|---|---|---|---|---|
| 1 | Anam AI | Realistis, perempuan | Done / standby | SDK resmi dipertahankan. Aktifkan melalui guard untuk melanjutkan uji browser. |
| 2 | bitHuman — Kadek, Expression 2 | Kartun 3D, cowok | Done — standby | Embed token resmi dan widget lokal. Transcript dan status mic lintas-origin tidak tersedia di parent. Live browser acceptance belum stabil. |
| 3 | Simli — Realistic Male (Lukas) | Realistis, cowok | Retained; Studio voice tersedia | Agent Studio tersimpan berhasil merender video/audio sapaan pada QA sintetis; model native Studio berbeda identitas dari gateway Luna perusahaan. |
| 4 | Beyond Presence Managed Agent | Avatar sesuai agent yang dipilih di Studio | Key PASS; live QA BLOCKED | Key valid (HTTP 204), tetapi daftar agent kosong (HTTP 200); agent ID belum ada. Tidak ada sesi vendor dibuat. |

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

| Kriteria (skala 1–5) | Anam | bitHuman | Simli | Beyond Presence |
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

## Hedra — assessment video asinkron (riwayat kandidat 4/4 awal, 2026-12-23)

**PASS riset:** GET model publik `https://api.hedra.com/v3/models/hedra-avatar` dan `/openapi.json` HTTP 200. Schema membutuhkan start_image, audio, prompt, aspect_ratio, resolution. Dokumentasi `https://www.hedra.com/docs/pages/developer/v3/model-jobs` menjelaskan submit job, antrean, polling dan download video. SSE job adalah update status/log, bukan stream percakapan WebRTC.

**IMPLEMENTED:** adapter capability response, endpoint assessment publik tanpa secret, panel setup terpisah, status cakupan 4/4 dan error guard yang benar. Simli tetap provider runtime lokal; tidak menghapus ketiga kandidat lain.

**BLOCKED:** kredensial Hedra tidak tersedia; asset kartun perempuan/audio belum disiapkan; belum ditemukan kontrak live duplex resmi yang bisa diverifikasi. **NOT TESTED:** generasi Hedra, kualitas visual, lip-sync Bahasa Indonesia, responsivitas real, suara, barge-in. Tidak ada skor/meter latensi atau klaim lulus. Tidak ada job generasi berbayar dijalankan.

**Langkah tim:** buat key v3 lewat console Hedra, simpan HEDRA_API_KEY hanya di .env.local; siapkan gambar/audio berizin untuk uji video terpisah. Konfirmasi akses produk/API realtime dengan Hedra bila diwajibkan untuk benchmark live. Sampai ada kontrak tersebut, Hedra tidak dapat disamakan dengan agent live. Referensi auth: https://www.hedra.com/docs/pages/developer/v3/authentication .

**PASS verifikasi lokal 4/4:** lint/typecheck/build; GET provider/status dan assessment HTTP 200; runtime tetap Simli; route legacy Anam 403; guard Hedra 403 nonaktif, 400 key kosong, 501 capability live dengan konfigurasi sintetis tanpa request vendor. Browser membuka panel setup/BLOCKED dan menutupnya; tidak ada media element atau job vendor yang dibuat. Browser QA ditutup.

### Uji asset Ayu dengan MP3 pengguna (2026-12-23)

**PASS persiapan:** gambar Ayu dan MP3 7,42 detik (mono, 24 kHz) tersedia; kedua upload Hedra HTTP 201. Estimasi API satu video 540p, 3:4 adalah US$0,185715. Preview input gambar dan MP3 disediakan di panel localhost.

**BLOCKED generasi:** satu submit ditolak HTTP 402 `INSUFFICIENT_BALANCE`; saldo API saat request US$0, biaya yang diperlukan US$0,185715. Tidak ada job dibuat atau hasil video diterima. Tidak ada retry otomatis atau pengisian saldo. **NOT TESTED:** output video, lip-sync, ekspresi hasil generasi. Live duplex tetap belum terverifikasi.

**Langkah berikut:** pengguna mendanai wallet API Hedra, kemudian minta ulang satu job; re-upload input bila URL sementara sudah kedaluwarsa. Pemutar lokal hanya menampilkan gambar/audio input, tidak mengklaim video generasi.

QA preview Ayu: image loaded, MP3 duration 7.42s and browser playback state playing; billing blocker visible, zero video elements. Lint, TypeScript and build pass. Actual speaker perception/output lip-sync are not claimed. Named QA browser closed.

## Kandidat live 4/4 — Beyond Presence (2026-12-23)

### PASS — kontrak dan implementasi

- Dokumentasi resmi mengonfirmasi `GET /v1/auth/verify`, `GET /v1/agents`, dan `POST /v1/livekit-rooms`. OpenAPI publik hanya mendokumentasikan pembuatan room; tidak ada operasi delete/end conversation di schema yang diperiksa.
- `POST /v1/livekit-rooms` memerlukan `agent_id`; respons menyediakan `livekit_url` dan `livekit_token` untuk client LiveKit.
- Adapter route berjalan server-side, menerima key dari `BEYOND_PRESENCE_API_KEY` atau alias lokal `API_KEY_BEYOND_PRESENCE`, dan hanya mengirim detail room ephemeral yang diperlukan kepada browser. Daftar agent lokal membatasi respons ke id, nama, avatar ID, dan bahasa; system prompt tidak dikirim.
- Renderer menggunakan `livekit-client` langsung, memulai izin mic dari tindakan pengguna, dan melakukan disconnect serta stop track lokal saat panel ditutup/unmount/pagehide. Transcript diproses hanya bila agent menerbitkan event LiveKit.

### PASS — validasi key

- Key lokal yang tersimpan diterima endpoint resmi `GET /v1/auth/verify` (HTTP 204).
- `GET /v1/agents?limit=50` mengembalikan HTTP 200 dengan daftar agent kosong. Tidak ada prompt atau data sensitif yang dicatat.

### BLOCKED — agent dan sesi nyata

- `BEYOND_PRESENCE_AGENT_ID` belum tersedia dan akun belum mempunyai Managed Agent. API key saja tidak cukup untuk membuat room.
- Tidak ada sesi dibuat dan tidak ada kredit vendor dikonsumsi.

### NOT TESTED

- Verifikasi key, pemuatan daftar agent, LiveKit room, video/audio browser, izin mikrofon, percakapan duplex, transcript, lip-sync, latency, dan durasi billing vendor.
- `room.disconnect()` membersihkan koneksi client dan track lokal, namun tidak membuktikan sesi backend langsung berakhir. Batas sesi agent dan perilaku billing harus dicek di Studio karena API resmi tidak mendokumentasikan endpoint end-session.

Buat Managed Agent di Beyond Presence Studio terlebih dahulu dan pilih avatar, LLM, voice, serta prompt. Setelah agent tersedia, buka `/api/avatar/beyondpresence/agents`, pilih ID, lalu tambahkan sebagai `BEYOND_PRESENCE_AGENT_ID`. Aktifkan provider lewat `ACTIVE_AVATAR_PROVIDER=beyondpresence` dan `PROVIDER_BEYONDPRESENCE_ENABLED=true`, lalu restart server. Jangan mengirim key atau token ke browser melalui env client maupun dokumentasi.
