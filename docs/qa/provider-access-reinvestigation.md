# Reinvestigasi MeshLite 3/4 dan bitHuman 4/4 — 29 Desember 2026

Basis audit: `96afe45200fd1ed5b420d7a2db64b91cdb4bbe47`. PDF unggahan user identik dengan PDF laporan final pada commit tersebut, 13 halaman. Ini addendum teknis; PDF/HTML laporan Antigravity tetap dipertahankan. Kandidat, API hostname, pipeline Deepgram/Luna/Ardi, UI, dan kredensial tidak diganti. Tidak ada revoke, rotasi key, pembelian paket, atau deployment.

## Ringkasan hasil uji baru

| Pemeriksaan nyata | Hasil | Kesimpulan yang didukung |
| :--- | :--- | :--- |
| Template vs `.env.local` vs `agent/.env` | Seluruh nilai provider yang dibutuhkan sama, alias cocok, 0 duplikat | Request tidak memakai key lama akibat sinkronisasi file pada checkpoint ini. Nilai secret tidak dicetak/disimpan di bukti. |
| MeshLite, request Node dari template | HTTP401 `KEY_INVALID`, 407ms, tanpa token sesi | Penolakan autentikasi pada endpoint resmi; terjadi di server, sebelum browser/CORS/avatar. |
| MeshLite, helper HTTP Python resmi terkini | HTTP401 `KEY_INVALID`, 304ms, tanpa token sesi | Kontrak SDK yang sama juga ditolak. Ini bukan bukti pasti bahwa semua kode/live lifecycle benar atau bahwa user salah memasukkan key. |
| bitHuman `/v1/validate`, key saat ini | HTTP200 `valid:true`, 980ms pada request Node | Key bitHuman valid. Tidak perlu regenerasi key untuk menyelesaikan gate paket. |
| bitHuman `/v1/me` | HTTP200, akun `active`, paket `free` / `membership_free`, 802ms | Konfigurasi akun terkonfirmasi melalui endpoint resmi, bukan perkiraan dari dashboard. Tidak merekam user ID/email/balance/token/SID. |
| bitHuman mint, Node | HTTP200, scoped token tersedia, 1071ms | Autentikasi mint dapat berhasil dengan kredensial yang sama. |
| bitHuman mint, adapter Python sebelum perbaikan | Timeout20.739s | Ada kegagalan transport yang terpisah dari entitlement Cloud. |
| bitHuman validasi, per alamat IPv4 hasil DNS resmi | Dua rute timeout sekitar7.6s; satu rute HTTP200 `valid:true` dalam913ms | Respons berbeda menurut rute dari host QA. Penyebab internal jaringan/CDN/upstream belum terbukti. IPv4-only tanpa pemilihan rute juga timeout. |
| bitHuman SDK resmi setelah perbaikan | Pemilihan rute541ms; mint200 tercapai1045ms sejak awal; Cloud403 `PLAN_REQUIRED`; keseluruhan2221ms termasuk cleanup | Perbaikan mengatasi pemilihan rute macet pada uji ini. Penolakan paket tetap nyata; belum ada wajah/audio live. |
| Readback cleanup request Cloud uji | 0 room milik uji tersisa | Room diagnostik dibersihkan. Bukan bukti penghentian billing sesi render berbayar yang berhasil. |

Angka adalah sampel terukur lokal, bukan SLA atau persentil. Metrik Node dan Python berasal dari percobaan berbeda. HTTP200 pada mint dan room join tidak membuktikan kemampuan rendering/voice.

## Perbaikan kode bitHuman

`agent/bithuman_transport.py` mencari paling banyak4 alamat dari DNS saat ini untuk **hostname resmi yang sama**, lalu menjalankan validasi kredensial read-only secara bersamaan dengan deadline5s per rute. DNS dibatasi3s. Probe tidak membuat token, room, atau sesi avatar. Semua master-secret header hanya dikirim server-side ke hostname resmi dengan TLS/SNI/certificate verification tetap aktif. Tidak ada IP hardcoded, proxy alternatif, host pengganti, atau TLS verification yang dimatikan.

Hanya koneksi pertama yang menjawab format validasi resmi dipertahankan. Probe lain dibatalkan dan koneksinya ditutup. Koneksi terpilih dipakai bersama untuk **satu** mint dan **satu** request startup Cloud; tidak ada retry/fan-out terhadap request berbayar. Respons autentikasi validasi `false` tetap diteruskan ke pemeriksaan autentikasi mint, bukan disamarkan sebagai keberhasilan.

Probe tanpa autentikasi sempat diuji sebagai rancangan awal, tetapi tidak cukup: edge bisa menjawab lokal sementara jalur backend yang memakai key masih macet. Versi final menggunakan validasi key read-only; hasil Cloud403 yang tercantum di atas berasal dari versi final. Keberhasilan rute pada satu sampel tidak menjamin gangguan jaringan tidak akan berulang.

`RoutedCloudAvatarSession` tetap memakai protokol/model dan implementasi resmi `AvatarSession`. SDK terpasang tidak menyediakan parameter publik untuk injeksi HTTP session; adapter mengisi seam `_http_session` yang diverifikasi pada source terpasang1.9.7 dan lewat tes request aktual SDK. Session transport ditutup saat gagal, dibatalkan, atau avatar diakhiri. Dependensi SDK perlu diuji ulang saat upgrade karena seam ini internal. Master key tidak diberikan ke SDK/room attributes; SDK tetap hanya menerima scoped token.

Batas waktu total startup kini65s (termasuk pemilihan rute, mint, dan SDK/join), lebih pendek dari batas browser75s. Pembatalan diteruskan ke cleanup transport/plugin agar pemilihan rute tidak memperpanjang startup melewati batas frontend.

## Verifikasi kode dan browser

- PASS lint, TypeScript, production build, dan agent readiness/pickling.
- PASS20 tes Python:6 transport,8Cloud,6Edge; PASS5 tes Bun pada origin/provider guard, payload, publisher, dan redaksi log.
- Uji browser **nyata** terhadap worker/devserver setelah perbaikan mencapai `ERROR` dengan `PLAN_REQUIRED`, tanpa `BITHUMAN_AUTH_TIMEOUT`, tanpa frame, dan audio tetap tidak aktif. Mikrofon browser QA menggunakan perangkat tiruan; ini bukan uji hardware atau duplex.
- Probe/perbandingan SDK sebelumnya juga menghasilkan403, bukan keberhasilan render. Tidak ada skenario yang diberi label voice PASS.
- Browser QA ditutup; room browser milik uji dihapus dan readback0tersisa. Server sementara dihentikan setelah QA. No production/hosted Preview.
- Adapter shared Ardi tetap identik dengan source Simli4594315. PDF/HTML/laporan final Antigravity tidak diubah.

## Akar hambatan yang masih tersisa

**bitHuman:** akses akun API/SDK Cloud ditolak dengan `PLAN_REQUIRED`, sejalan dengan paket Free yang dibaca melalui `/v1/me` dan dokumentasi autentikasi vendor. Mengganti key atau meningkatkan timeout tidak membuka entitlement. Tanpa perubahan akses akun oleh pemilik/vendor, kode tidak dapat membuat Cloud avatar tersedia secara sah. Tidak dilakukan pembelian atau jalan pintas untuk menghindari penolakan akses.

**MeshLite:** lapisan validasi key endpoint resmi menolak request dari kedua client, termasuk helper terbaru. Header Bearer, endpoint `/api/v1/client-sessions`, payload publishable key/origin/avatar/audio `livekit`, dan key yang terbaca sudah diverifikasi. Belum ada bukti untuk menentukan apakah penyebab internalnya pemetaan key/workspace, status akses, atau gangguan validasi layanan. Penolakan `KEY_INVALID` saja tidak membuktikan penyebab billing/origin, dan tidak boleh diganti menjadi diagnosis yang lebih spesifik tanpa bukti. Perbaikan frontend tidak dapat membuat server menerbitkan token ketika autentikasi tetap ditolak.

Tidak ada alasan berbukti untuk meminta user mengulang revoke/generate key. Penyelesaian MeshLite yang tersisa memerlukan pemeriksaan validasi key **yang sudah ada** oleh pemilik Console/vendor. Contoh ringkasan untuk pemeriksaan internal (belum dikirim kepada siapa pun): “Secret Test aktif yang sama, sinkron di semua file, ditolak401 KEY_INVALID pada POST/api/v1/client-sessions melalui Node dan helper Python resmi. Mohon verifikasi pengenalan key serta pemetaan workspace/environment pada server. Tidak meminta rotasi key.” Jangan menyertakan secret/token/SID atau raw body dalam tiket.

## Batas hasil

MeshLite dan bitHuman tetap **BLOCKED untuk live acceptance**. Perbaikan transport bukan klaim bahwa video/audio/duplex kini lulus. Tidak ada skor visual, FPS, lip-sync, atau latensi percakapan baru. Laporan PDF sebelumnya masih merekam hasil historis yang benar; addendum ini menambahkan bukti isolasi rute dan validasi akun terbaru. Antigravity tetap pemilik pembaruan PDF jika nantinya diperlukan.

Referensi resmi yang diperiksa ulang:

- https://github.com/meshlite-avatar/livekit-plugins-meshlite/blob/main/livekit/plugins/meshlite/api.py
- https://meshlite.io/docs (kontrak melalui dokumentasi terindeks; fetch halaman langsung pada audit ini ditolakHTTP403)
- https://docs.bithuman.ai/api/authentication
- https://docs.bithuman.ai/api/billing
- https://docs.bithuman.ai/platforms/livekit

Periksa hasil verifikasi lokal dan source publikasi terbaru pada jurnal tugas. Bukti raw request/body/token tidak disertakan dalam dokumen ini.

## Audit screenshot Console user — 29 Desember 2026

Sepuluh screenshot Console diperiksa dan dicocokkan dengan konfigurasi lokal, tanpa menyalin key atau mengubah akun.

| Bukti screenshot | Audit terhadap konfigurasi / arti temuan |
| :--- | :--- |
| MeshLite Projects: website `http://localhost:3000`, Test site | Origin dan environment Test sesuai template, root env, dan agent env. Jangan mengganti browser ke127.0.0.1 atau port lain tanpa mencocokkan origin. |
| MeshLite project dan avatar Thomas pada Identifiers | Project ID dan avatar ID cocok di ketiga file lokal. Tidak ada alasan dari screenshot ini untuk mengganti avatar/project. |
| MeshLite key disamarkan pada For developers | Prefix environment dan penanda suffix yang terlihat cocok dengan konfigurasi lokal. Ini hanya kecocokan penanda, bukan pembuktian penuh isi key atau penerimaan autentikasi server. Publishable key lokal juga Test; screenshot tidak menampilkan seluruh pasangan key/statusnya. |
| MeshLite “Waiting for the code” dan tab “Code to paste” aktif | Tidak membuktikan penyebab401. Isi tab **LiveKit agent** belum terbuka pada screenshot; instruksi khusus Console itulah bukti yang masih diperlukan untuk membandingkan integrasi dengan dokumentasi publik. Jangan menyimpulkan bahwa project/origin belum diatur. |
| bitHuman Studio: Kadek, Expression2 | Agent code cocok dengan konfigurasi lokal. Keberadaan model dan kemampuan Launch di Studio tidak membuktikan entitlement Cloud API/SDK. |
| bitHuman Share: Private, Public off, Embed off | Pengaturan jalur share/embed. Tidak mengubah diagnosis Cloud403PLAN_REQUIRED; tidak perlu menyalakan Public/Embed untuk mengatasi gate paket pada integrasi LiveKit yang sedang diuji. |
| bitHuman Credits:48 kredit paket tersisa, top-up0 | Kredit tersedia bukan bukti akses API/SDK. Tidak diklaim habis kredit; error yang teramati adalah PLAN_REQUIRED. |
| bitHuman Plan: “Your plan” pada Free, “Talk on bithuman.ai. API and SDK from Creator.” | Mengonfirmasi secara eksplisit bahwa akun Free saat ini tidak membuka API/SDK yang dibutuhkan integrasi ini. Creator pada screenshot tercantum$20/bulan dengan API/SDK/embed; tidak ada pembelian dilakukan. |
| bitHuman Developer: API Secrets tersedia | Bisa membuat/melihat key tidak berarti API Cloud diizinkan oleh paket akun. Key yang ada tetap dipertahankan; jangan revoke/generate ulang. |

Tidak ada request vendor atau uji render baru pada audit screenshot ini. Kedua kandidat tetap BLOCKED berdasarkan hasil request sebelumnya. Untuk MeshLite, bukti berikutnya adalah teks/kode dari tab **LiveKit agent** project yang sama (nilai secret/token dihapus), bukan key baru. Untuk bitHuman, aktivasi akses API/SDK oleh pemilik/vendor tetap menjadi gate; screenshot saja tidak mengaktifkannya. Audit ini tidak mengubah source aplikasi, environment, provider, maupun PDF Antigravity.

## Instruksi LiveKit Console diterima — 30 Desember 2026

User telah menempelkan kedua contoh lengkap (Python agent dan HTML/browser) serta menyatakan belum menekan Create key. Urutan `ctx.connect()` → `AvatarSession.start()` → `session.start()`, origin, avatar, dan RPC `meshlite.session_token` sesuai alur branch MeshLite. Backend memakai plugin0.4.0 yang memenuhi syarat>=0.3.0.

Contoh Console terbaru mewajibkan browser SDK1.11.87 dan mencantumkan `SDK_UPGRADE_REQUIRED`; branch MeshLite masih memuat1.11.85. CDN resmi1.11.87 berhasil diambil dengan Node, HTTP200, bundle mendeklarasikan versi1.11.87 dan `mount`/`attachLiveKit`. SDK upgrade dan explicit `server` akan menjadi scope perbaikan MeshLite berikutnya, bukan penggantian provider/pipeline. Upgrade player saja tidak memperbaiki penolakan autentikasi401 pada request server.

Screenshot Console juga menampilkan **“Publishable key (test): to create”**, sementara file lokal memuat nilai Test non-placeholder. Ini adalah ketidaksesuaian yang harus direkonsiliasi; belum membuktikan bahwa local publishable key menyebabkan `KEY_INVALID`, maupun bahwa secret yang ada perlu diganti. User perlu memeriksa Manage keys untuk publishable Test yang terdaftar pada workspace project ini. Jika memang belum ada, hanya buat jenis Publishable/Test bila pilihan itu tersedia; pertahankan secret/API key yang sudah ada. Jangan memilih pembuatan secret baru untuk mencoba memperbaiki401 lagi. Bila dialog hanya menawarkan secret, hentikan dan periksa jenis key/layar lebih lanjut.

Simpan publishable key yang terdaftar pada `MESHLITE_PUBLISHABLE_KEY` di template kredensial lokal, update baris yang ada, jangan dikirim ke chat. Sesudah sumber Console cocok, jalankan sync in-place dan uji kontrak resmi kembali. SDK1.11.87 **belum diterapkan ke source branch MeshLite pada audit ini**; belum ada retest autentikasi/render dengan pasangan yang dipastikan dari Console. Branch aktif tetap bitHuman untuk menjaga file laporan/handoff Antigravity pada worktree yang sama; tidak ada source/env/provider/account yang diubah.
