# Matrix comparison — hasil evaluator AI, 2 Januari 2027

**Penilai dan pelaksana QA: Codex (AI), bukan Head of IT.** Head of IT menerima nilai terisi beserta bukti dan batas kesimpulannya. Pemilik desain/ekspor PDF tetap Antigravity; PDF lama tidak diubah oleh pengujian ini.

**Status terbaru: 3 kandidat pernah berhasil live (SpatialReal, Simli, MeshLite), 1 masih BLOCKED akses paket (bitHuman Cloud).** MeshLite perusahaan sekarang benar-benar LIVE di browser evaluator: SDK 1.11.88 dan dokumen iframe HTTP 200. Temuan lama 401 akun pribadi dan 403/challenge browser tetap riwayat, bukan status akhir perusahaan. Tidak ada bypass Cloudflare, impor profil pribadi, perubahan provider atau pembelian paket.

## 1. Lingkup dan provenance

- Aplikasi lokal `http://localhost:3000`; branch `feat/livekit-3-meshlite`; kode diuji pada `8c702a0fa9aef149f004512454212eb32ba0fb3f`.
- Browser evaluator terpisah dari browser user, microphone sintetis; skenario utama dikirim melalui tombol resmi 1-klik `lk.chat` dengan mic mute.
- Desktop **1440×900** dan viewport mobile asli **390×844** pada sesi yang sama. Mobile adalah emulasi/resize langsung, bukan crop desktop atau pengujian HP fisik.
- Pipeline tidak berubah: Deepgram `nova-3 multi`, Luna `gpt-6-luna`, Edge `id-ID-ArdiNeural` PCM16k, plugin MeshLite 0.4.0. Player menjadwalkan output WebAudio 24kHz; itu format playback browser, bukan perubahan TTS bersama.
- Skor SpatialReal/Simli berasal dari laporan historis yang sudah ada, bukan klaim pengujian ulang kedua branch hari ini. SpatialReal masih baseline Eric; Simli Eric ACC user + Ardi QA teknis. Perbandingan belum sepenuhnya apple-to-apple pada TTS dan kelengkapan uji.

## 2. Hasil pengujian MeshLite

| Skenario | Hasil | Bukti aktual dan batasnya |
| :--- | :--- | :--- |
| Koneksi, render wajah, greeting otomatis | **PASS** | Avatar Holly tampil; UI LIVE; greeting identik tercatat. UI Join **364 ms**, Avatar-ready **8.003 ms**. Angka Avatar-ready bukan pengukuran first-pixel. |
| Harga Avanza | **PASS setelah retry; percobaan pertama FAIL** | Jawaban menyebut **Rp350.000 lepas kunci / Rp850.000 sopir+BBM per hari**, sesuai knowledge development; menyebut placeholder dan perlu konfirmasi tim. Percobaan pertama tidak menghasilkan jawaban sampai pertanyaan berikutnya dikirim sekitar **165 detik** kemudian. Jangan menghapus kegagalan ini dari laporan. |
| Antar-jemput Bandara Ngurah Rai | **PASS pada percobaan pertama** | Jawaban menyebut tarif placeholder **Rp100.000 sekali jalan**, titik temu dikonfirmasi; menanyakan jadwal/durasi/unit/lokasi. Pengulangan untuk capture tidak mulai bersuara dalam jendela **60 detik**; ini kegagalan tambahan, bukan pengulangan PASS. |
| Persyaratan WNA / pertanyaan Inggris | **PASS teks + event playback** | Jawaban Inggris menyebut paspor dan International Driving Permit untuk self-drive; driver tersedia tanpa SIM penyewa; final rate/schedule dikonfirmasi tim. Pelafalan Inggris dan aksen belum dinilai melalui uji dengar akustik. Retry tambahan untuk capture juga tidak mulai bersuara dalam60 detik. |
| Kontinuitas audio bandara | **PASS terbatas pada jadwal buffer** | Rekonstruksi output source: **24.000 Hz mono, 26,400 detik, 10 buffer**, gap terjadwal maksimum **0 ms**, peak **0,6747**, RMS **0,1340**. Ada PCM non-senyap. Bukan bukti loopback speaker, volume fisik, atau tidak adanya seluruh jeda fonetik. |
| Desktop/mobile dan transcript | **PASS layout; ada catatan ergonomi** | Wajah, badge dan kontrol tampil; drawer transcript bisa dibuka/ditutup. Mobile tidak overflow horizontal; panel **375×844** dalam viewport 390×844 (15px scrollbar). Kontrol utama **81,75×56px**; tombol tutup **44×44px**, belum memenuhi target48px. Desain terkunci tidak diubah. |
| Lip-sync / FPS kuantitatif | **NOT TESTED secara valid** | Wajah ter-render dan player mengirim event speech. Tidak ada pengukuran offset bibir-audio. Counter decoder reset ketika klip berganti; rAF terpengaruh overhead QA/rekaman sehingga tidak digunakan sebagai FPS engine. |
| STT mikrofon fisik, spoken barge-in, kualitas dengar ID/EN | **NOT TESTED** | Fake microphone dan klik template tidak membuktikan pengenalan ucapan atau duplex pengguna nyata. Skor teks multibahasa tidak dianggap skor pengucapan. |

### Latensi yang benar-benar diukur

| Jawaban lengkap | Klik pertanyaan → event mulai playback | Durasi start→finish | Posisi selesai dari player |
| :--- | ---: | ---: | ---: |
| Bandara (pertama) | **32,386 s** | **26,579 s** | 26,410 s |
| WNA / Inggris (pertama) | **16,607 s** | **16,305 s** | 16,114 s |
| Avanza (retry) | **20,898 s** | **19,083 s** | 18,898 s |

Untuk **3 jawaban lengkap berhasil**: median **20,898 s**, rerata **23,297 s**, rentang **16,607–32,386 s**. Ini sampel kecil yang hanya mencakup jawaban selesai; tiga percobaan tanpa jawaban tetap dilaporkan terpisah, tidak disembunyikan dalam rata-rata. Latensi adalah **end-to-end klik→playback event**, bukan latensi renderer MeshLite murni atau suara yang didengar mikrofon loopback.

Log worker bersama juga memuat `ConnectionClosedBeforeAudio` dari Edge TTS. Karena user punya sesi paralel, jumlah seluruh error log tidak boleh dianggap jumlah error sesi evaluator. Kegagalan awal tanpa speech memang teramati pada sesi evaluator, tetapi pemetaan setiap exception ke setiap pertanyaan belum terkonfirmasi. Prefetch TTS dan waktu Luna ikut memengaruhi TTFA; jangan menyimpulkan keterlambatan seluruhnya akibat renderer MeshLite.

## 3. Decision matrix terisi oleh AI

Skala 1–5, makin tinggi makin baik. **Nilai adalah judgment evaluator dengan bukti parsial, bukan seluruhnya metrik terukur.** Bobot 100% tidak berarti cakupan QA 100%. SpatialReal/Simli mempertahankan skor historis; MeshLite dinilai dari uji sekarang. bitHuman yang tidak dapat dirender **tidak diberi skor kualitas fiktif 0/1**.

| Kriteria | Bobot | SpatialReal¹ | Simli¹ | MeshLite² | bitHuman Cloud³ |
| :--- | ---: | ---: | ---: | ---: | :--- |
| Efisiensi biaya produksi | 25% | 4,5 | 4,5 | **3,5** | N/A — gate paket |
| UX mobile | 20% | 4,0 | 4,0 | **4,0** | N/A — tidak live |
| Visual / ekspresi / lip-sync | 20% | 4,5 | 4,0 | **3,5** | N/A — tidak live |
| Latensi respons / interupsi | 15% | 4,5 | 3,5 | **2,0** | N/A — tidak live |
| Akurasi multibahasa | 10% | 3,5 | 3,5 | **3,5** | N/A — tidak live |
| Setup / stabilitas / maintenance | 10% | 4,0 | 4,0 | **2,5** | N/A — akses terblokir |
| **Total berbobot /5** | **100%** | **4,25** | **4,00** | **3,28** | **Tidak eligible kualitas live** |

¹ Skor reviewer historis, provisional; bukan hasil retest identik pada tanggal ini. SpatialReal belum mempunyai bukti Ardi dan spoken barge-in yang setara Simli. ² Skor provisional evaluator sekarang untuk implementasi end-to-end yang diuji. ³ Cloud menolak **403 PLAN_REQUIRED**; bukti Billing Free/API-SDK mulai Creator tetap berlaku. Ini gate akses, bukan bukti kualitas AI buruk.

**Perhitungan MeshLite:** `(3,5×25%)+(4,0×20%)+(3,5×20%)+(2,0×15%)+(3,5×10%)+(2,5×10%) = 3,275`, dibulatkan half-up menjadi **3,28/5**. Tidak ada normalisasi ulang bobot untuk menyembunyikan kriteria yang buktinya lemah.

### Alasan setiap nilai MeshLite

| Nilai | Alasan evaluator dan batas penilaian |
| :--- | :--- |
| Biaya **3,5** | Menggunakan referensi pricing publik pada laporan 29–30 Desember; paket flat-rate menarik, tetapi entitlement/limit aktual company tidak diaudit billing. Harga **tidak diverifikasi ulang hari ini**, bukan biaya per sesi hasil metering. Tidak ada angka baru atau klaim unlimited. |
| Mobile **4,0** | Wajah dan kontrol terbaca pada viewport asli390×844, transcript drawer berfungsi dan tidak overflow horizontal. Dikurangi karena close 44px dan ruang/scrollbar; performa/baterai HP fisik belum diuji. |
| Visual **3,5** | Penilaian tampilan wajah yang benar-benar terlihat dan presentasi player saat live. Wajah kepala–bahu rapi, namun watermark besar, karakter Holly bertema Natal belum brand-final. **Komponen lip-sync/ekspresi temporal belum diukur**; nilai gabungan ini estimasi parsial dengan keyakinan rendah, bukan klaim lip-sync presisi. |
| Respons **2,0** | TTFA jawaban selesai16,607–32,386 detik terasa lambat untuk survei live; tiga percobaan tidak mendapat speech pada jendela observasi. Ini penalti sistem bersama Luna/TTS+avatar, bukan benchmark renderer saja. Spoken barge-in belum terbukti. |
| Multibahasa **3,5** | Jawaban ID/EN serta harga/dokumen sesuai KB yang diuji. Voice Ardi sama dengan baseline riset. Pelafalan/aksen dan STT fisik belum terverifikasi; tidak diberi nilai 4–5 berdasarkan transcript semata. |
| Setup **2,5** | Akhirnya live setelah sync env dan fix RPC/lifecycle, tetapi riwayat auth/challenge serta respons yang tidak keluar menurunkan kesiapan operasi. Edge TTS riset tidak punya SLA. Jangan menganggap semua gate historis masih aktif. |

**Rekomendasi evaluator:** shortlist sementara tetap SpatialReal/Simli berdasarkan bukti historis dan nilai yang tersedia; MeshLite kini **layak masuk pembanding live**, bukan lagi gagal render. Jika harus memilih pilot dari stack yang telah diuji audio panjang/interupsi, **Simli menjadi pilihan pilot bersyarat**; SpatialReal memimpin angka historis tetapi belum acceptance Ardi seragam. Belum ada pemenang pengadaan final yang lulus protokol identik; mengganti Edge riset dengan Azure AI Speech resmi Ardi lalu retest identik diperlukan sebelum PO. Head of IT tidak diminta mengisi nilai.

## 4. Artefak untuk PDF Antigravity

Semua path gambar di bawah adalah artefak lokal, tidak ikut commit. Gunakan gambar asli, bukan mockup atau crop desktop menjadi portrait.

- `artifacts/screenshots/meshlite-evaluator-desktop-live-2027-01-02.png` — desktop 1440×900, LIVE/Listening dengan greeting; bukan bukti sedang berbicara.
- `artifacts/screenshots/meshlite-evaluator-mobile-live-2027-01-02.png` — viewport 390×844, LIVE/Thinking saat menunggu jawaban Avanza; bukan sesi pada HP fisik.
- `artifacts/screenshots/meshlite-user-live-2027-01-02-redacted.png` — bukti user terpisah, 1920×1080, label room disamarkan; jangan dianggap screenshot standar evaluator.
- `artifacts/recordings/meshlite-evaluator-airport-2027-01-02.wav` — PCM source WebAudio bandara26,400 detik, untuk audit kontinuitas; bukan rekaman speaker fisik.
- `artifacts/recordings/meshlite-evaluator-2027-01-02.webm` — video-only 1440×900/168,067 detik; **tidak ada audio track**.

**Instruksi revisi PDF:** ubah ringkasan menjadi3 pernah live / 1 BLOCKED; masukkan matrix terisi dan keterbatasan tiap skor; ubah halaman MeshLite dari blocker-only menjadi hasilLIVE beserta latensi dan kegagalan sporadis; pertahankan bitHuman PLAN_REQUIRED/buktiBilling, perbedaan TTS, dua skenario biaya LiveKit dan seluruh harga lama berlabel snapshot. Jangan menyebut semua4lulus atau menugaskan Head of IT menilai. PDF lama tetap arsip; hasil ini adalah bahan revisi, bukan klaim PDF sudah diperbarui. Detail kontrol/cleanup tambahan dicatat pada hasil final di bawah.


## 5. Kontrol, cleanup dan cakupan final

- **Enam pengiriman pertanyaan aktual** (greeting dikecualikan): **3 jawaban lengkap**, **3 tanpa speech pada jendela observasi**. Semua3 jenis pertanyaan akhirnya punya1jawaban sukses; ini tidak berarti semua 6 percobaan PASS atau estimasi reliabilitas populasi. Tiga yang tidak selesai: Avanza pertama sekitar165 detik, bandara retry setidaknya60 detik, Inggris retry setidaknya60 detik.
- **Mute/unmute UI PASS:** label berubah ke `Bisukan mikrofon` setelah aktivasi mic sintetis, kemudian dikembalikan mute sebelum cleanup. Ini bukan microphone hardware acceptance.
- **Interupsi saat speaking NOT TESTED:** klik manual terjadi setelah jawaban Avanza selesai sehingga tidak valid mengukur barge-in. Dua percobaan tambahan untuk capture/interupsi tidak menghasilkan speech dalam60 detik. Tidak ada angka interupsi MeshLite yang dikarang.
- **Cleanup PASS:** tutup panel menghasilkan0 iframe,0 elemen audio/video dan tidak ada panel; browser QA ditutup. Room evaluator yang tepat dihapus, readback **0 room evaluator tersisa**. Tidak ada room user lain yang dihapus. Ini verifikasi room cleanup, bukan audit billing vendor.
- **Tidak ada perubahan kode aplikasi, UI, pipeline atau env pada fase penilaian ini.** Lint/typecheck/build dan13 Bun + 14 Python PASS adalah hasil tahap sebelumnya pada source 8c702a0; tidak diklaim dijalankan ulang untuk dokumen ini. Tidak ada hosted Preview/production; server lokal normal dipertahankan untuk user.
- Instrumentasi Proxy awal yang gagal, selector capture yang tidak mengirim pertanyaan, screenshot post-reply dan counterFPS invalid **dikecualikan** sebagai bukti sukses. Rekonstruksi audio, event dan screenshot tidak diklaim sebagai uji dengar manusia.
