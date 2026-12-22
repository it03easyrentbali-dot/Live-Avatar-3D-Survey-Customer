# Benchmark 4 AI Live Avatar — Easy Rent Bali

## Tujuan dan batas

Sandbox ini membandingkan empat kandidat avatar suara dalam satu aplikasi lokal. Semua kandidat memakai skenario rental Easy Rent yang sama. Ini eksperimen development lokal, tidak terhubung ke database atau website produksi, dan tidak di-deploy.

**Progres implementasi: 2/4.** Anam AI telah terintegrasi sebagai kandidat standby; bitHuman Kadek / Expression 2 menjadi kandidat aktif. Simli dan Hedra masih pending. Koneksi model custom `EasyRent Luna` di Anam Lab dan token route Anam pernah berhasil; uji audio/WebRTC penuh di browser tetap perlu dilakukan manual.

## Matriks kandidat

| # | Kandidat | Visual | Status | Catatan |
|---|---|---|---|---|
| 1 | Anam AI | Realistis, perempuan | Done / standby | SDK resmi dipertahankan. Aktifkan melalui guard untuk melanjutkan uji browser. |
| 2 | bitHuman — Kadek, Expression 2 | Kartun 3D, cowok | Active — 2/4 | Embed token resmi dan widget lokal. Transcript dan status mic lintas-origin tidak tersedia di parent. |
| 3 | Simli | Realistis, cowok | Pending — 3/4 | Belum ada adapter atau kredensial yang disiapkan. |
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

Untuk bitHuman, transcript/status suara di parent tidak tersedia; catatan QA harus dilakukan manual dari embed. Jangan menganggap status embed `load` membuktikan koneksi mic sukses.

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

Harga vendor perlu diverifikasi saat kandidat dijalankan; nilai estimasi lama tidak dipakai sebagai fakta benchmark. Semua kandidat tetap dipisahkan melalui registry/adapter agar penambahan provider tidak menghapus konfigurasi sebelumnya.

## Hasil uji lokal bitHuman (2026-12-22)

- Halaman sandbox terbuka dengan HTTP 200 pada `http://127.0.0.1:3002`.
- Satu `POST /api/avatar/session` berhasil mengembalikan HTTP 200 dan payload sesi valid. Nilai token/SID tidak dicatat dan embed tidak dibuka pada request ini.
- Pada percobaan browser sesudahnya, request sesi timeout dan UI menampilkan error koneksi. Iframe Kadek tidak termuat; izin mikrofon tidak diminta dan percakapan suara, lip-sync, interupsi maupun cleanup koneksi live belum dapat dinilai.
- Panel ditutup, browser QA ditutup, dan dev server yang dimulai untuk tes dihentikan. Port 3000 sedang occupied namun tidak dapat dijangkau dari proses ini, jadi smoke memakai port 3002.
- Kesimpulan: token API pernah berhasil, tetapi sesi avatar suara live belum terverifikasi karena akses ke endpoint provider tidak stabil dari host uji.
