# MeshLite — diagnosis error user dan fix RPC/startup, 2 Januari 2027

## Penyebab yang terverifikasi

Screenshot user pukul09:36 menunjukkan LiveKit berhasil join (245 ms) lalu SDK gagal tanpa wajah. Log worker pada09:34–09:36 mencatat **MeshLite HTTP401 KEY_INVALID** saat membuat sesi. Jadi keberhasilan room WebRTC tidak sama dengan keberhasilan autentikasi avatar. Sebab internal penolakan pasangan key oleh MeshLite belum diketahui; ini bukan bukti key tidak diisi atau kuota habis.

Audit kode/SDK terpasang menemukan tiga cacat lokal yang memperburuk diagnosis dan teardown:

1. **Satuan RPC salah:** kode mengirim `responseTimeout: 20`, sedangkan `livekit-client@2.26.3` mengharapkan **milidetik**, bukan detik. Source terpasang `src/room/rpc/utils.ts` dan `src/room/rpc/client/RpcClientManager.ts` memverifikasi kontrak ini. Nilai20 di-clamp SDK menjadi8.000ms, bukan target20detik. Uji browser diagnostik juga melihat RPC1502 tanpa payload provider; timeout transport itu tidak boleh diterjemahkan menjadi key salah atau kuota habis.
2. **Error asli tertutup:** callback penolakan token di-normalisasi SDK menjadi error player umum. Error player/iframe yang datang lebih dulu juga memutus room sehingga hasil autentikasi belum sempat tampil. UI lalu mengarahkan user ke dugaan origin/kuota, padahal log worker menyatakan401.
3. **Greeting setelah sesi ditutup:** entrypoint tetap memanggil `session.say()` setelah startup/room berhenti. Log mencatat `AgentSession is closing, cannot use say()` dan `room disconnected while waiting for participant`, lalu job exit nonzero. Cleanup hanya didaftarkan setelah avatar.start berhasil sehingga pembatalan awal kurang terlindungi.

Warning **“RPC response received before ack”** sendiri tidak membuktikan satu akar masalah. Source client dapat mengeluarkannya ketika future selesai/reject sebelum ACK; jangan menyamakan warning itu dengan kegagalan WebRTC atau bukti kuota. Tidak memodifikasi dependency LiveKit untuk menyembunyikan warning.

## Perbaikan

- Timeout RPC menjadi **20.000ms**, dengan regression test yang gagal pada nilai lama20.
- Callback RPC menampilkan pesan sanitasi spesifik sebelum error generik SDK; detail mentah, token dan identifier sesi tidak diteruskan ke UI.
- Preflight memakai **RPC resmi yang sama** dengan callback SDK. Initial token di-share satu promise agar tidak mint dua kali; reconnect/expired meminta token baru. Tidak membuat endpoint proxy atau mengubah API provider.
- Attach SDK tetap sebelum connect. Mikrofon dipublikasikan seperti alur resmi sebelum preflight; Python RTC terpasang menunggu visitor ACTIVE. Jika autentikasi gagal, room dan track dibersihkan; UI tidak mengklaim audio aktif.
- Error media yang datang lebih dahulu ditahan sampai autentikasi selesai agar tidak menutupi401. Timeout transport ditampilkan sebagai RPC timeout, bukan KEY_INVALID.
- Helper startup mempertahankan urutan resmi `avatar.start → session.start`, lalu menunggu handoff resmi sebelum greeting. Handoff **bukan bukti visual-ready**; LIVE tetap bergantung event playerready di browser.
- Startup dibatalkan dan resource parsial ditutup saat room/session tutup atau visitor keluar. Expected closing exceptions ditangani; error integrasi yang tidak dikenal tetap dilempar. Job dihentikan bersih jika startup tidak jadi. Shutdown callback didaftarkan sebelum avatar.start.
- Tidak mengubah Deepgram nova-3 multi, Luna gpt-6-luna, shared Edge Ardi PCM16k, desain Desktop/Mobile, lk.chat, key, paket atau provider.

## Verifikasi nyata dan batas hasil

**PASS fix lokal:** browser nyata menampilkan **“KEY_INVALID / HTTP401”** dari respons MeshLite, bukan hanya banner generik. Desktop1440×900 dan mobile390×844 direkam tanpa overflow; mobile terakhir diuji sebagai sesi tersendiri. Setelah error:0iframe/0elemen media. Close saat startup juga diuji. Named QA browser ditutup. Log verifikasi setelah restart berisi0exception closing/visitor-disconnect dan0unhandled job exception; startup berakhir bersih tanpa greeting pada penolakan.

**Tetap BLOCKED eksternal:** MeshLite masih menolak autentikasi401. Bukti iframe403 `cf-mitigated: challenge` pada pengujian sebelumnya tetap berlaku sebagai temuan terpisah, bukan bukti bahwa quota habis. Perbaikan timeout/pesan/cleanup tidak mengaktifkan entitlement atau pengenalan key di server vendor. Tidak mengklaim avatar sudah berhasil bicara; render, lip-sync, suara dan duplex tetap NOT TESTED.

**Checks:**12Bun +14Python PASS, lint/typecheck/build/agent readiness diperiksa pada publikasi. Tes mencakup callback error asli, pembatalan stale, deduplikasi initial token, unit timeout, pembeda transport/provider, startup authenticated-handoff, disconnect, session close, cancellation, timeout dan propagasi error asli.

Screenshot lokal untuk revisi PDF Antigravity:

- `artifacts/screenshots/meshlite-auth-fix-2027-01-02-desktop.png` —1440×900, UI menampilkan401 spesifik.
- `artifacts/screenshots/meshlite-auth-fix-2027-01-02-mobile.png` —390×844 asli, sesi mobile terpisah, bukan crop desktop.
- Label room disembunyikan hanya untuk privasi gambar; state ERROR dipertahankan. Gambar/jurnal tidak ikut commit. PDF lama tidak diubah.

**Caption yang disarankan:** “Setelah fix timeout RPC dan lifecycle, aplikasi berhasil memperlihatkan penyebab penolakan sesi: MeshLite401 KEY_INVALID. LiveKit terhubung tetapi avatar belum tersedia. Ini bukti penanganan error yang akurat, bukan kelulusan voice/render.”

## Gate eksternal berikutnya

Pemilik akun/vendor perlu memastikan pasangan Test secret/publishable diakui untuk project yang sama dan memeriksa kebijakan Cloudflare pada jalur embed LiveKit resmi. Tidak perlu meminta user merotasi key atau membuka akun lagi sebagai tebakan. Ringkasan teknis tanpa rahasia tersedia pada [hasil retest sebelumnya](meshlite-retest-2027-01-02.md). Tidak ada pesan Support yang dikirim otomatis.
