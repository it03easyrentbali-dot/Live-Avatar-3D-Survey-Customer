# MeshLite 3/4 — retest konfigurasi akun baru, 2 Januari 2027

## Hasil

**BLOCKED — autentikasi sesi dan pengiriman iframe. Belum ada render wajah atau voice acceptance.** Mengganti akun tidak menghasilkan bukti bahwa kegagalan sebelumnya disebabkan kuota habis. Tidak ada response kuota/limit pada pengujian ini.

| Tahap | Hasil aktual | Batas kesimpulan |
| :--- | :--- | :--- |
| Konfigurasi | Template, root env dan agent env sama untuk seluruh pengaturan MeshLite; alias secret/avatar cocok, Test prefixes, tanpa whitespace atau duplikat | Format dan kecocokan lokal bukan bukti key diakui vendor |
| Readiness | PASS: MeshLite, Deepgram nova-3 multi, Luna gpt-6-luna, Edge Ardi PCM16k | Tidak membuktikan vendor live tersedia |
| Browser SDK 1.11.87 | LiveKit join 1.178 ms; iframe HTTP 403, `cf-mitigated: challenge`, `server: cloudflare`; berakhir AVATAR_TIMEOUT | Bukan pengukuran latensi jawaban atau bukti kuota habis |
| Rilis resmi | GET `/api/v1/sdk/stable` HTTP 200 menyatakan **1.11.88**; JS dan definisi tipe versi tersebut HTTP 200, dibaca sebelum perubahan | Pin diperbarui sesuai versi resmi; tidak mengubah core pipeline/UI |
| Browser SDK 1.11.88 | Script HTTP 200; join 1.134 ms; iframe `/embed/1.11.88/index.html` HTTP 403 dengan **`cf-mitigated: challenge`**; ERR_BLOCKED_BY_RESPONSE; berakhir AVATAR_TIMEOUT | Upgrade player tidak membuka challenge Cloudflare; tidak ada wajah/audio berhasil |
| Helper Python resmi 0.4.0 | `create_client_session` mengembalikan **HTTP 401 KEY_INVALID**, 637 ms, memakai konfigurasi tersimpan | Gate autentikasi independen dari browser. Sebab internal pengenalan key belum diketahui; bukan alasan meminta secret baru berulang |
| Cleanup | Modal ditutup: 0 iframe / 0 elemen media; browser QA ditutup; API readback 0 room MeshLite tersisa | Satu delete sempat menerima 404 akibat room sudah hilang; readback akhir 0 mengonfirmasi cleanup. Tidak membuktikan billing setelah render sukses |

Response iframe juga berisi `X-Frame-Options: SAMEORIGIN`, `Cross-Origin-Resource-Policy: same-origin`, dan `Cross-Origin-Embedder-Policy: require-corp`. Itu adalah header **dokumen challenge yang diterima**, bukan bukti bahwa kebijakan embed aplikasi vendor normal selalu melarang iframe. Challenge menjelaskan respons browser yang terlihat, tetapi belum menjelaskan mengapa Cloudflare memilih challenge pada request ini. Tidak mengklaim masalah hanya terjadi di headless atau pasti terjadi pada semua perangkat.

## Perubahan lokal dan invariants

- Pin player **1.11.87 → 1.11.88** dan regression loader diselaraskan. Tidak mengganti avatar engine, API host, LLM, STT, TTS, palet, typography, proporsi stage atau lk.chat.
- Types/JS resmi diambil sebelum integrasi; `mount`, `sessionToken`, `attachLiveKit` dan event masih sesuai kontrak. Tetap attach sebelum connect; tidak menambahkan audio fallback yang akan menyamarkan kegagalan wajah.
- Tidak melewati challenge, mem-proxy iframe, memalsukan origin/identitas browser, membuat akun/key lain, membeli paket atau mengirim pesan ke vendor.
- Bukti lama 30 Desember **auth PASS 696 ms** tetap historis untuk konfigurasi sebelumnya; konfigurasi akun saat ini memiliki hasil **401 KEY_INVALID**. Jangan mengganti salah satunya dengan klaim global bahwa autentikasi selalu berhasil/gagal.

## Screenshot dan PDF berikutnya

- `artifacts/screenshots/meshlite-retest-2027-01-02-desktop-error.png` — viewport asli 1440×900.
- `artifacts/screenshots/meshlite-retest-2027-01-02-mobile-error.png` — viewport asli 390×844, **bukan crop desktop**. Ini state ERROR dari sesi yang sama setelah resize, bukan sesi live mobile terpisah.
- Keduanya tanpa overflow horizontal; label room disembunyikan hanya untuk privasi pada screenshot. File lokal tidak ikut Git; screenshot lama tidak ditimpa.
- Caption: **“Retest MeshLite, 2 Januari 2027: player resmi 1.11.88 berhasil dimuat, tetapi iframe ditolak challenge Cloudflare HTTP 403 dan berakhir AVATAR_TIMEOUT. Probe autentikasi terpisah juga menghasilkan 401 KEY_INVALID. Tidak ada render wajah/voice acceptance; kuota habis belum terbukti.”**
- Bukti bitHuman 4/4: [catatan screenshot Billing 2 Januari](bithuman-billing-evidence-2027-01-02.md) tersedia pada branch bitHuman dan di folder bersama; tetap gate paket Creator, bukan token habis. Antigravity menambahkan gambar Billing yang identitas akunnya telah disamarkan pada revisi PDF berikutnya. PDF saat ini tidak diubah pada retest ini.

## Langkah eksternal yang diperlukan

Minta vendor memeriksa **pengenalan secret/publishable untuk project/environment yang sama** dan mengizinkan jalur embed resmi melewati challenge interaktif pada integrasi LiveKit yang sah. Tidak meminta user merotasi key lagi. Request sesi server dan iframe browser adalah dua jalur berbeda; memperbaiki salah satu belum membuktikan jalur lain lulus.

Ringkasan untuk Support (belum dikirim): “Official Python plugin 0.4.0 returns 401 KEY_INVALID for our saved matching Test configuration. The official stable player 1.11.88 loads successfully, but its embed document returns 403 with cf-mitigated: challenge and X-Frame-Options: SAMEORIGIN when embedded at http://localhost:3000. Please check project API entitlement/key recognition and the Cloudflare policy for the supported LiveKit embed flow. No credentials or session identifiers attached.”

Jangan menilai suara, lip-sync, ekspresi, FPS, kualitas jawaban atau duplex sebagai PASS/FAIL kualitas avatar karena tahap render belum tercapai. Semua aspek tersebut **NOT TESTED** pada retest ini.
