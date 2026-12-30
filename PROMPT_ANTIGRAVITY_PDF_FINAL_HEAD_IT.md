# Prompt lengkap Antigravity — PDF final untuk Head of IT

Salin instruksi di bawah ke Antigravity dengan membuka folder proyek yang sama. File lokal tersedia bersama; chat Paseo tidak otomatis tersinkron. Jangan menyalin folder kredensial atau browser profile ke proyek lain.

---

Anda bertugas sebagai penyusun laporan eksekutif Easy Rent Bali. **Buat revisi PDF hasil evaluasi final 4 Live Avatar 3D (LiveKit)** dengan desain sederhana, rapi, profesional, ringkas dan mudah dipahami Head of IT. Tugasnya dokumentasi dan desain PDF, bukan implementasi ulang atau uji berbayar.

## 1. Folder dan sumber kebenaran

Buka `/home/it03/.paseo/worktrees/1plp8mkn/jazzy-kolibri`. Periksa cwd, `git status -sb` dan HEAD; branch penyerahan `feat/livekit-4-bithuman`. Jangan checkout main atau mengganggu pekerjaan lain. Baca berurutan:

1. `LAPORAN_PERBANDINGAN_FINAL_LIVE_AVATAR.md` — terutama penutupan dan klasifikasi deployment terbaru 30 Desember 2026.
2. `rencana_evaluasi_final_4_live_avatar_livekit.md` dan `HANDOFF_ANTIGRAVITY_LAPORAN_FINAL.md`.
3. `artifacts/jurnal_progres_evaluasi.md` lengkap — sumber kronologis lokal, tidak boleh di-commit.
4. `docs/qa/meshlite-comparison-disposition.md`, `docs/qa/meshlite-livekit.md`, `docs/qa/bithuman-livekit.md`, `docs/qa/provider-access-reinvestigation.md` dan `docs/handoff/live-avatar-evidence.json`.
5. Screenshot asli di `artifacts/screenshots/` dan PDF/HTML lama di `pdf_documentation/evaluasi_final_livekit/` sebagai referensi visual, bukan sumber status terbaru. Gunakan `git show` untuk QA branch lain jika perlu, tanpa berpindah branch.

Jika bukti berbeda, gunakan pembaruan bertanggal paling baru dan jelaskan provenance; jangan menggabungkan metrik berbeda menjadi satu hasil yang tampak seragam.

## 2. Keputusan dan fakta yang wajib muncul

**Penugasan evaluasi 4/4 selesai: 2 berhasil live, 2 BLOCKED. Ini bukan 4/4 acceptance produksi.** Kandidat final hanya SpatialReal, Simli, MeshLite, bitHuman; jangan mengganti dengan Anam, Protoface atau kandidat benchmark lama.

- **1/4 SpatialReal:** berhasil diuji live dengan baseline ElevenLabs Eric; screenshot resmi masih READY. Render di browser/on-device, bergantung layanan vendor; bukan self-hosted penuh.
- **2/4 Simli:** berhasil live dan suara Eric telah ACC user. Shared Edge Ardi lulus QA teknis, tetapi TTFA jawaban panjang 42,979 detik; subjective acceptance Ardi/Inggris belum disahkan. Renderer cloud Simli, bukan self-hosted.
- **3/4 MeshLite:** auth pulih (token 696 ms, secret tetap), SDK 1.11.87. Render tetap BLOCKED: iframe HTTP 403 / AVATAR_TIMEOUT, user juga gagal tampil. **Dugaan kuota/paket belum terkonfirmasi**, jangan tulis kuota habis sebagai penyebab pasti. Desain renderer browser dengan player/auth vendor; rendering aktual belum berhasil. Voice/lip-sync/duplex NOT TESTED.
- **4/4 bitHuman Kadek Expression 2:** key valid, akun Free aktif, scoped mint HTTP 200; startup Cloud HTTP 403 PLAN_REQUIRED. Console menyatakan API/SDK mulai Creator: ini gate paket yang terkonfirmasi, bukan kesalahan key. Creator $20/bulan hanya snapshot referensi, bukan quotation baru. Jalur yang dicoba cloud; model `.imx` / self-hosted tidak diuji. Voice/lip-sync/duplex NOT TESTED.

Tampilkan tabel cloud vs self-hosted: **SpatialReal = browser + layanan vendor; Simli = cloud; MeshLite = browser + layanan vendor (render BLOCKED); bitHuman = cloud (paket BLOCKED). Tidak ada stack sepenuhnya self-hosted.** Next.js/worker lokal tidak mengubah fakta seluruh jalur memakai LiveKit Cloud, STT Deepgram dan TTS eksternal; Luna endpoint perusahaan.

Tetap tampilkan perbedaan Eric vs Ardi. Edge TTS adalah pilihan riset tanpa SLA/jaminan unlimited; Azure AI Speech resmi Ardi atau ElevenLabs berbayar merupakan opsi produksi, bukan perubahan yang sudah diterapkan.

## 3. Struktur dan desain PDF

Target **4–6 halaman A4 portrait**, margin 18 mm, body sekitar 10,5–11 pt, caption minimal 9 pt. Jika perlu halaman tambahan agar nyaman dibaca, utamakan keterbacaan. Hindari paragraf panjang, dekorasi ramai dan tabel lebar yang dipaksa mengecil.

Susunan yang disarankan:

1. Ringkasan keputusan: tujuan, 2 live / 2 blocked, tabel status empat kandidat, rekomendasi bersyarat.
2. Arsitektur cloud/browser/self-hosted + core pipeline dan batas apple-to-apple.
3. Bukti QA dan akar kendala: pisahkan PASS, BLOCKED dan NOT TESTED; metrik hanya yang benar-benar diukur.
4. Harga, kuota, simulasi biaya dan decision matrix ringkas dari laporan sumber. Jelaskan asumsi dan tanggal pricing. Jangan mengarang angka/skor atau menilai kandidat BLOCKED sebagai kualitas buruk. Skor SpatialReal 4,25 dan Simli 4,00 adalah penilaian sementara dalam dokumen sumber, bukan bukti kelulusan produksi seragam. MeshLite/bitHuman tidak eligible untuk skor kualitas live; jangan diganti nol.
5. Bukti visual dan kesimpulan/tindak lanjut; tambah halaman bila perlu untuk screenshot utuh.

Gunakan footnote: **“Harga merupakan snapshot referensi publik per 29 Desember 2026; perlu verifikasi ulang sebelum pengadaan/PO.”** Jika melakukan verifikasi resmi baru, cantumkan tanggal dan URL terpisah, jangan diam-diam mengubah tanggal bukti lama. Jangan menjanjikan Azure otomatis menghilangkan seluruh latensi tanpa uji nyata. Teks “render cloud” berarti render avatar di server; perangkat tetap melakukan decode/playback video, bukan nol penggunaan GPU/CPU.

Rekomendasi harus menyebut shortlist SpatialReal/Simli dan syarat acceptance voice seragam sebelum memilih pemenang/PO. Tidak membeli paket untuk menyelesaikan dokumen ini. MeshLite perlu klarifikasi vendor jika evaluasi dibuka lagi; bitHuman perlu entitlement API/SDK. Kedua hal itu bukan pekerjaan yang telah selesai.

## 4. Screenshot yang jujur dan utuh

Gunakan pasangan `{spatialreal,simli,meshlite,bithuman}-{desktop,mobile}.png` di `artifacts/screenshots/`. Periksa dimensinya: desktop 1440×900, mobile asli 390×844. **Dilarang crop desktop menjadi portrait, mengarang tampilan LIVE atau mengubah screenshot agar seolah berhasil.** Gunakan gambar proporsional utuh; jangan membuat layar HP sangat kecil agar delapan gambar muat dalam satu halaman.

Caption tiap gambar harus menyebut provider, viewport, state yang terlihat dan batas QA: SpatialReal READY dengan live historis; Simli LIVE era Eric; MeshLite/bitHuman setup/READY bukan bukti percakapan berhasil. Untuk kendala terbaru gunakan teks/caption dan bukti aman, bukan Console mentah berisi token/SID. Rekaman historis jika dirujuk harus menyebut branch/TTS saat direkam. Tidak perlu menjalankan sesi vendor baru atau mengambil ulang screenshot live yang saat ini BLOCKED.

## 5. Output, audit dan keselamatan

- Buat HTML print-ready dengan background ikut tercetak, gambar Base64/path absolut dan tabel/figure `break-inside: avoid`. Pecah tabel secara logis bila melebihi satu halaman.
- Pertahankan PDF/HTML lama. Hasil revisi baru: `pdf_documentation/evaluasi_final_livekit/easy-rent-evaluasi-final-4-live-avatar-livekit-head-it-revisi-2026-12-30.html` dan `.pdf`. Sebelum menulis, periksa file target; bila sudah ada, pilih nama revisi berikutnya agar tidak menimpa pekerjaan lain.
- Konversi **setiap halaman PDF ke PNG** dalam subfolder audit revisi. Inspeksi visual seluruh halaman: font nyaman, tidak ada clipping/overlap, gambar utuh/tajam, tabel lengkap dan status BLOCKED jelas. Periksa searchable text juga; ekstraksi teks saja bukan audit visual.
- Dilarang membuka/menampilkan isi `.env.local`, `agent/.env` atau template kredensial. Tidak ada key, token, SID, auth header, raw response atau identifier sesi dalam PDF, screenshot, log publik atau commit. Jangan rotasi key, mengganti API/provider, membeli paket, deploy, mengubah UI atau menghapus folder pra-eksis.
- Update tabel ringkasan jurnal in-place dan tambahkan entri append-only setelah task selesai, termasuk jumlah halaman, pemeriksaan visual, source Git, batas bukti dan lokasi output. Jangan stage jurnal/rekaman/credentials/build/next-env.d.ts atau seluruh folder evidence. Ikuti aturan commit scoped pada branch yang diizinkan; jangan force-add aset yang di-ignore.
- Akhiri dengan link/path PDF dan HTML, jumlah halaman, hasil audit visual seluruh halaman, perubahan yang dilakukan serta batas bukti. Jangan mengklaim PDF sudah dibuat sebelum file final benar-benar dihasilkan.

**Kriteria selesai:** Head of IT langsung memahami mana berhasil, mana terblokir dan mengapa; mana cloud/browser, biaya referensi dan risiko; serta keputusan berikutnya, tanpa membaca seluruh riwayat debugging.
