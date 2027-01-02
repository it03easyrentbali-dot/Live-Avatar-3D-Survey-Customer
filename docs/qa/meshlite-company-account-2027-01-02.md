# MeshLite 3/4 — akun perusahaan, 2 Januari 2027

## Review env dan koreksi yang dilakukan

User beralih dari akun pribadi yang suspended ke akun perusahaan yang aktif. Nilai key tidak dicatat dalam dokumen ini. Status akun aktif berasal dari Console yang diperlihatkan user; API diuji terpisah.

- Template kredensial dan `.env.local` manual sudah cocok untuk8pengaturan MeshLite, dengan prefix Test dan alias secret/avatar sesuai. Project dan avatar cocok dengan screenshot Console perusahaan (Holly).
- **`agent/.env` masih memuat pasangan key/project sebelumnya.** Worker Python memuat file ini lebih dahulu (`override=False`), lalu root env hanya mengisi variabel yang belum ada. Jadi mengedit `.env.local` saja belum memperbarui worker.
- Dijalankan `scripts/sync-local-env.mjs`, update in-place; komentar dan nama variabel benchmark lama dipertahankan,0duplikat. Tidak mencetak key, menambah akun, merotasi key atau mengubah layanan pipeline.
- Server lama dihentikan dan runner di-restart setelah sync. Verifikasi readiness menunjukkan MeshLite + Deepgram nova-3 multi + Luna gpt-6-luna + shared Edge Ardi PCM16k.

## Hasil uji dengan akun perusahaan

| Tahap | Bukti aktual | Status |
| :--- | :--- | :--- |
| Konsistensi konfigurasi | Template/rootenv cocok; agentenv disinkronkan; alias dan origin localhost benar;0duplikat | PASS |
| Autentikasi resmi | Python plugin0.4.0 `create_client_session` menerbitkan token dalam **1.033ms**, tanpa menyimpan nilainya | PASS |
| Handoff browser | Worker mencatat **“MeshLite session handed to the visitor page”**, tanpa KEY_INVALID | PASS |
| LiveKit | Room join pertama **552ms**, run verifikasi deadline **611ms** | PASS transport; bukan latensi jawaban |
| Player | SDK **1.11.88** dimuat HTTP200 | PASS |
| Dokumen iframe | `/embed/1.11.88/index.html` HTTP403, `cf-mitigated: challenge`, `server: cloudflare`, `ERR_BLOCKED_BY_RESPONSE` | BLOCKED render |
| Kebijakan parent localhost | Tidak ada header Content-Security-Policy maupun X-Frame-Options pada halaman parent yang diuji | Tidak ada bukti parent CSP memblokir iframe |
| Wajah/audio/lip-sync/duplex | Tidak ada render/voice avatar yang terverifikasi | NOT TESTED |

Header dokumen challenge juga berisi `X-Frame-Options: SAMEORIGIN`, CORP `same-origin` dan COEP `require-corp`. Ini header respons challenge yang diterima, bukan pembuktian bahwa iframe normal MeshLite selalu dilarang. Alasan internal Cloudflare memilih challenge belum diketahui. Tidak mengakali challenge, membuat proxy, mengubah origin atau mengganti engine untuk memaksakan PASS.

**Kesimpulan terkini:** akun perusahaan berhasil membuat dan menyerahkan sesi resmi. **Jangan lagi memakai401akunpribadi sebagai status akun perusahaan ini.** Hambatan saat ini adalah pengiriman dokumen iframe oleh vendor/Cloudflare, bukan bukti kuota habis, larangan custom Luna/Deepgram/TTS, atau ketidakcocokan key perusahaan.

## Perbaikan batas startup

Saat handoff lulus tetapi iframe tidak pernah mengirim eventready, UI sebelumnya dapat tetap CONNECTING tanpa batas. Ditambahkan watchdog **60detik**, dihentikan saat playerready, sesi dibatalkan atau ditutup. Jika auth sudah lulus tetapi render belum siap, UI menampilkan **RENDER_TIMEOUT** lalu membersihkan room, mikrofon dan iframe; pesan tidak menyimpulkan key salah/kuota habis. Batas lokal ini tidak membuka akses Cloudflare dan bukan kelulusan avatar.

Unit regression memeriksa deadline pada embed diam, pembatalan setelahready/close dan signal yang sudahaborted. Run browser aktual mencapai RENDER_TIMEOUT setelah60detik, lalu0iframe/0elemen media dan0roomMeshLite pada API readback. NamedQA ditutup. Log akunperusahaan berisi handoffPASS, tanpaKEY_INVALID, tanpa closingexception dan tanpa unhandledjobexception. Pipeline/UI visual/lk.chat dan credential security tetap.

Checks lokal:13Bun +14Python, lint, typecheck dan agentreadinessPASS; productionbuild juga PASS (0error).

## Bukti untuk revisi PDF Antigravity

- `artifacts/screenshots/meshlite-company-2027-01-02-desktop.png` —viewport asli1440×900.
- `artifacts/screenshots/meshlite-company-2027-01-02-mobile.png` —viewport asli390×844 dari resize sesi yang sama, bukan sesi voice mobile terpisah dan bukan crop desktop.
- Label room disamarkan hanya untuk privasi screenshot. State yang terlihat harus mengikuti caption aktual, jangan disebutLIVE.
- Caption: **“MeshLite akun perusahaan, 2 Januari 2027: autentikasi dan handoff sesi resmi berhasil. Render masih terblokir karena dokumen iframe menerima challenge Cloudflare HTTP403. Aplikasi menghentikan startup setelah60detik; belum ada voice/render acceptance.”**
- Screenshot credential editor tidak dipakai sebagai bukti PDF. PDF/HTML lama tidak diubah. Evidence screenshot/jurnal lokal tidak ikut Git.

## Langkah berikutnya

Pemilik layanan MeshLite perlu memeriksa rule Cloudflare pada jalur `/embed/1.11.88/index.html` untuk embed LiveKit resmi di `http://localhost:3000`. Akun perusahaan sudah lulus auth; **tidak perlu membuat atau merotasi key lagi** untuk memperbaiki penolakan dokumen ini.

Pesan Support siap pakai (belum dikirim):

> Our active company workspace can now create a LiveKit client session with the official Python plugin0.4.0, and the visitor successfully receives the session token. SDK1.11.88 loadsHTTP200, but its embed document `/embed/1.11.88/index.html` returnsHTTP403 with `cf-mitigated: challenge` and `X-Frame-Options: SAMEORIGIN` when embedded at our authorized `http://localhost:3000` origin. Please check the Cloudflare policy for this supported embed path. Our parent page sends no CSP or X-Frame-Options header. We are not including secrets or session identifiers.

Sumber kontrak: https://meshlite.io/docs dan instruksi LiveKit Console yang diberikan user. Uji browser memakai mikrofon sintetis/headless, bukan pengesahan uji dengar perangkat fisik. Riset sampai gate eksternal ini tidak boleh ditulis sebagai4/4livePASS.
