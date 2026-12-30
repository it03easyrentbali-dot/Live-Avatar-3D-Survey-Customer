# Handoff Antigravity — Laporan Final 4 Live Avatar (LiveKit)

> **Penutupan terbaru — 30 Desember 2026:** User menutup penugasan evaluasi 4/4 dengan 2 live berhasil (SpatialReal/Simli) dan 2 BLOCKED (MeshLite/bitHuman). Gunakan [prompt lengkap revisi PDF](PROMPT_ANTIGRAVITY_PDF_FINAL_HEAD_IT.md) sebagai instruksi terbaru bila target output/gaya di bawah berbeda. Laporan root kini memuat klasifikasi cloud/browser: tidak ada deployment sepenuhnya self-hosted yang diuji. MeshLite: kuota/paket masih dugaan, render403 terkonfirmasi; bitHuman: API/SDK mulai Creator, PLAN_REQUIRED terkonfirmasi. Jangan mengubah dua hasil ini menjadi empat voice acceptance PASS. PDF lama tetap arsip; revisi baru belum dibuat oleh Paseo.

> **Checkpoint terbaru30Des2026:** Sebelum merevisi PDF, baca `docs/qa/meshlite-comparison-disposition.md`, `docs/qa/meshlite-livekit.md` dan jurnal lokal. SourceMeshLite7729d85 mengatasi auth dengan publishableTest terdaftar/secretunchanged, SDK1.11.87. Ujiuser mobile360×800:join450ms laluERROR;render/voicebelumlulus. Dugaan kuota belum terbukti. Laporan/PDF29Desember adalah snapshot historis; pastikan statusauthbaru dan batasbukti dipropagasikan ke seluruh tabel/caption. Tidak perlu API/provider/keyrotation/upgrade atau sesi baru untuk mencatat hasilcomparisonini.

Tanggal: 29 Desember 2026. Pemilik penyusunan laporan/HTML/PDF final: **Antigravity**, sesuai pilihan user. Paseo menyiapkan implementasi, bukti QA, dan handoff ini; PDF final belum dibuat pada handoff ini.

## 1. Sinkronisasi dan pembagian kerja

Folder bersama yang harus dibuka di Paseo **dan** Antigravity:

```text
/home/it03/.paseo/worktrees/1plp8mkn/jazzy-kolibri
```

Jika kedua aplikasi membuka path fisik tersebut, file Markdown, screenshot, dan PDF yang disimpan tersedia langsung pada filesystem yang sama. Riwayat chat/memori agen tidak otomatis ikut tersinkron. Gunakan dokumen di disk sebagai sumber bersama dan baca ulang file sebelum menulis.

Nama folder atau branch yang sama saja belum membuktikan folder fisiknya sama. Periksa:

```sh
pwd
git rev-parse --show-toplevel
git branch --show-current
git status -sb
git log -1 --format='%H %s'
```

Branch handoff: `feat/livekit-4-bithuman`. Kode aplikasi yang menjadi basis bukti terbaru: `c2f9c11e700c711d0d07913331904770ca4bf2c5`. Commit dokumentasi setelahnya tidak berarti sesi avatar sudah berhasil. Tidak ada hosted Preview/deployment; lingkungan hanya localhost.

Git menyinkronkan file tracked melalui commit/push/pull antar-checkout. **Git tidak membawa** jurnal lokal yang gitignored, screenshot/rekaman yang tidak di-commit, atau PDF lokal. Membuka clone utama di `Documents/...` merupakan folder kerja berbeda walaupun berbagi repository Git. Untuk handoff ini, gunakan path worktree di atas; jangan menyalin seluruh project/env atau mengubah aturan ignore untuk mengunggah bukti lokal.

Pembagian penulisan:

- Paseo: handoff dan manifest ini, implementasi/QA yang sudah dipublikasikan.
- Antigravity: Fase 8, laporan final, desain HTML, dan ekspor/audit PDF; boleh memperbarui jurnal setelah membaca versi terbarunya.
- Hanya satu agen menulis jurnal/plan bersama, melakukan Git mutation, build, atau mengendalikan dev server pada satu waktu. Jangan menjalankan dua agen yang mengedit file sama bersamaan.
- Sebelum menyerahkan kembali: simpan file, update tabel jurnal + append entri, catat sumber Git dan pemeriksaan yang benar-benar dilakukan. Chat saja bukan sinkronisasi dokumentasi.

## 2. Baca sumber kebenaran secara berurutan

1. `AGENTS.md` — aturan workspace, secret, Git, dan alat.
2. `rencana_evaluasi_final_4_live_avatar_livekit.md` — master plan; termasuk koreksi TTS dan disposisi BLOCKED di bagian akhir.
3. `artifacts/jurnal_progres_evaluasi.md` — jurnal kronologis penuh, **lokal/gitignored**. Baca tabel ringkasan dan seluruh log, bukan hanya entri awal Simli yang membahas audio patah-patah.
4. `docs/handoff/live-avatar-evidence.json` — snapshot sumber Git dan hash aset; untuk memeriksa perubahan, bukan pengganti isi jurnal.
5. `docs/qa/bithuman-livekit.md` dan dokumen QA masing-masing branch. Gunakan `git show <commit>:<path>` untuk membaca branch lain tanpa checkout.
6. `rencana_benchmark_4_ai_live_avatar.md`, `artifacts/reports/ai-live-avatar-matrix-head-it.html`, dan PDF sebelumnya — **referensi historis/desain**.

Ledger Paseo untuk audit sumber: `.planning/2026-12-29-bithuman-cloud-final/` (`scope.md`, `task_plan.md`, `tracking.json`, `findings.md`, `progress.md`, `events.jsonl`), semuanya lokal/gitignored. Gunakan path eksplisit, jangan mengambil plan tugas lain dari pointer active bersama. Ledger ini menyimpan gate live yang belum lolos; pulihkan plan milik tugas Antigravity sesuai aturan workspace sebelum menulis. Jangan membuat dua penulis pada satu ledger.

Penting: HTML/PDF matrix lama memakai kandidat Anam, bitHuman, Simli, Protoface. Isi itu tidak boleh dipakai sebagai hasil final untuk SpatialReal, Simli, MeshLite, bitHuman. Jangan meneruskan daftar kandidat, harga, skor, atau caption lama tanpa verifikasi.

Jangan membaca/mencetak isi kredensial untuk tugas laporan. Nama variabel boleh disebut; API key, token, SID, auth header, dan raw log upstream tidak boleh masuk laporan, terminal, gambar, maupun commit. Jika ada bukti tambahan di luar folder ini, minta lokasi/artifact yang dipilih user; jangan menelusuri private chat/session store otomatis.

## 3. Status faktual pada checkpoint ini

**Empat kandidat sudah diimplementasikan dan dicoba; bukan empat kandidat lulus acceptance live.** User menetapkan kandidat tetap dan menolak penggantian API/provider maupun rotasi key lagi. Hasil BLOCKED adalah hasil evaluasi yang harus dilaporkan, bukan alasan untuk diam-diam mengganti engine.

| Kandidat | Branch / source yang dipublikasikan | Hasil dan batas bukti |
| :--- | :--- | :--- |
| SpatialReal | `feat/livekit-1-spatialreal` · `32e14816128bdebeb500c6a9f277b01815f9f34a` | Ada bukti uji live historis dengan Eric. Load 1367–7215ms, join sekitar 540–660ms; probe audio 2.431s/2.431s, max gap 20ms. Screenshot yang tercatat READY tidak boleh disebut LIVE; cek gambar sebelum caption. |
| Simli | `feat/livekit-2-simli` · `45943152ea339d0c042a30982311e7379f5fa1eb` | Kelancaran audio Eric di-ACC user. Setelah beralih ke Ardi ada QA teknis greeting/jawaban panjang: PCM70.690s, remote62.660s, loss0, jitter2ms, TTFA42.979s (lambat). Ini pengukuran berbeda, bukan bukti durasi seluruh jawaban identik. Acceptance subjektif Ardi/EN belum tercatat. |
| MeshLite | `feat/livekit-3-meshlite` · `5fb2af1275105335ee79bcb556507d3ffcaf6e73` | **BLOCKED:** secret baru tetap ditolak HTTP401 KEY_INVALID oleh plugin resmi dan request Node independen; iframe403. Penyebab internal penolakan belum pasti. Setup/local checks PASS, live face/audio/lip-sync/duplex NOT TESTED. |
| bitHuman Cloud / Kadek | `feat/livekit-4-bithuman` · `c2f9c11e700c711d0d07913331904770ca4bf2c5` | **BLOCKED:** mint token pernah200 (1.187s), startup403 PLAN_REQUIRED; respons menyebut akses API/SDK mulai Creator. Uji user berikutnya juga mengalami mint timeout20s. Token lokal200 dan LiveKit101 tidak membuktikan avatar siap. Belum ada frame/audio Cloud; lip-sync/duplex NOT TESTED. |

Harga/paket di atas hanya menyebut respons gate yang teramati, bukan verifikasi semua pricing produksi. Kegagalan timeout tidak cukup untuk menetapkan penyebab jaringan/vendor secara pasti. Local tests PASS juga tidak membuktikan seluruh adapter live pasti benar.

BitHuman terbaru: lint, typecheck, build, agent readiness PASS; 13 Python tests (7Cloud+6Edge) dan 5Bun PASS. QA error UI terbaru memakai respons **simulasi lokal**, viewport asli1440×900 dan390×844, tanpa vendor session: ERROR/label audio tidak aktif, nol overflow, close menyisakan0 elemen media. Jangan tulis ini sebagai live acceptance.

BitHuman Cloud menggunakan plugin resmi dan scoped runtime token; tidak memerlukan `.imx`. Master secret tidak boleh diteruskan ke room attributes/browser. Empat room QA terdahulu diverifikasi sudah tidak tersisa; penghentian billing sesi berbayar sukses belum teruji. Managed Kadek iframe lama adalah bukti historis jalur berbeda, bukan bukti Cloud/shared pipeline saat ini.

## 4. Perbedaan core pipeline yang wajib terbuka

- STT: Deepgram `nova-3`, `language="multi"`.
- LLM: internal sub2api `gpt-6-luna`.
- Simli final, MeshLite, bitHuman: Edge TTS `id-ID-ArdiNeural`, PCM16k; shared adapter tidak berubah dari source Simli final.
- SpatialReal masih memiliki bukti Eric / ElevenLabs; jangan menyatakan TTS empat kandidat sudah 100% identik.
- Edge tidak mempunyai jaminan unlimited/SLA. TTFA42.979s adalah baseline Simli/Ardi, bukan metrik bitHuman/MeshLite.
- Catat Azure AI Speech resmi Ardi / ElevenLabs berbayar dengan suara native sebagai opsi produksi yang perlu verifikasi biaya; jangan membeli atau mengganti pipeline pada tugas PDF.

## 5. Aset tersedia dan standar bukti visual

Semua delapan file berikut ada secara lokal pada checkpoint handoff; manifest mencatat dimensi dan hash. Screenshot desktop asli1440×900, mobile asli390×844. **Dilarang crop desktop menjadi mobile.**

| Kandidat | Desktop | Mobile | Label yang boleh dipakai |
| :--- | :--- | :--- | :--- |
| SpatialReal | `artifacts/screenshots/spatialreal-desktop.png` | `artifacts/screenshots/spatialreal-mobile.png` | Historical setup/READY sesuai catatan; periksa isi sebelum menentukan caption. |
| Simli | `artifacts/screenshots/simli-desktop.png` | `artifacts/screenshots/simli-mobile.png` | Bukti screenshot historis; bukan otomatis bukti revisi Ardi terbaru. |
| MeshLite | `artifacts/screenshots/meshlite-desktop.png` | `artifacts/screenshots/meshlite-mobile.png` | Setup/READY, bukan LIVE avatar. |
| bitHuman | `artifacts/screenshots/bithuman-desktop.png` | `artifacts/screenshots/bithuman-mobile.png` | Setup/READY, bukan LIVE avatar. |

Rekaman QA Simli: `artifacts/recordings/simli-audio/` (lokal/gitignored). Baca jurnal untuk relasi file, skenario, timestamp dan source sebelum mengutip. Tidak semua file media pra-eksis boleh diasumsikan terkait evaluasi final.

PDF referensi lama:

- `artifacts/reports/easy-rent-ai-live-avatar-matrix-head-it.pdf`
- `pdf_documentation/finalwithgambar/real_final/easy-rent-ai-live-avatar-matrix-head-it.pdf`

Jangan hapus/overwrite aset pra-eksis atau meng-stage seluruh folder artifacts/pdf_documentation/tmp. Kualitas UI desktop/mobile, palet, tipografi, stage, dan lk.chat tetap terkunci. Jangan menjalankan ulang sesi vendor yang sudah BLOCKED hanya demi screenshot. Jika screenshot LIVE SpatialReal/Simli belum tersedia, beri caption jujur dan catat kekurangannya; jangan membuat gambar seolah-olah LIVE.

## 6. Deliverable Fase 8 milik Antigravity

1. Buat `LAPORAN_PERBANDINGAN_FINAL_LIVE_AVATAR.md` di root. Isi ringkasan eksekutif, status PASS/BLOCKED/NOT TESTED, pros/cons/risiko, sumber teknis, verifikasi pricing resmi bertanggal, simulasi100/500/2000menit, matrix berbobot dan rekomendasi keputusan bersyarat.
2. Gunakan bobot master plan: biaya25%, mobile20%, visual/lip-sync20%, latensi/interupsi15%, bahasa10%, setup/stabilitas10%. **Jangan mengarang skor kualitas yang belum diuji** agar tabel tampak penuh. Gunakan status eksplisit “Tidak terukur — BLOCKED [alasan]”, jelaskan denominator/eligibility dan jangan mengubahnya menjadi nol/1 atau total5/5 palsu. Pisahkan kesiapan integrasi dari kualitas render/voice. Jika pemenang menyeluruh tidak didukung bukti seragam, rekomendasikan shortlist/keputusan sementara beserta syaratnya.
3. Tidak ada placeholder kosong. Harga yang tidak dipublikasikan ditulis “Tidak dipublikasikan/perlu penawaran” beserta sumber; biaya yang tidak bisa dihitung tidak boleh diisi angka buatan. Pisahkan asumsi kurs, minimum paket, biaya LLM/infrastruktur internal, STT/TTS dan transport. Internal tidak otomatis berarti seluruh biaya operasional nol.
4. Buat HTML dan PDF baru di `pdf_documentation/evaluasi_final_livekit/`, nama PDF `easy-rent-evaluasi-final-4-live-avatar-livekit-head-it.pdf`. Ini target baru; folder/output belum dibuat oleh Paseo. Pertahankan PDF lama sebagai arsip.
5. A4, margin18mm, font nyaman, tabel tidak terpotong, gambar utuh dengan caption fungsi/state/sumber QA. Gunakan path absolut atau Base64 untuk gambar. Sesuaikan halaman dengan isi; jangan memaksa sedikit halaman dengan font kecil.
6. Render setiap halaman PDF ke PNG pada subfolder output baru, inspeksi visual **semuanya**; periksa gambar, pagination, tabel, keterbacaan, 0secret dan kejelasan BLOCKED. Laporkan halaman/file final yang benar-benar dihasilkan.
7. Update jurnal: tabel ringkasan in-place + entri kronologis append-only. Catat pemeriksaan/harga/sumber/sourceGit dan batas bukti. Commit/push hanya dokumen milik tugas yang sudah diperiksa; jangan stage env, jurnal gitignored, rekaman, build, next-env.d.ts, atau folder lokal pra-eksis. Jangan berpindah ke main atau mengubah source/avatar provider. Jika path output baru ternyata diabaikan Git, laporkan; jangan force-add folder evidence atau mengubah ignore diam-diam.

Paseo tidak mengirim pesan otomatis ke Antigravity dan tidak membuat PDF pada handoff ini. User cukup membuka worktree yang sama di Antigravity dan memberikan prompt di bawah.

## 7. Prompt siap ditempel ke Antigravity

> Buka folder `/home/it03/.paseo/worktrees/1plp8mkn/jazzy-kolibri`. Baca `HANDOFF_ANTIGRAVITY_LAPORAN_FINAL.md`, master plan, jurnal lokal lengkap, dan `docs/handoff/live-avatar-evidence.json`. Verifikasi cwd/Git dan aset sebelum menulis; baca dokumen QA cabang lain dengan git show tanpa checkout main. Saya menunjuk Antigravity untuk menyusun Fase8 dan PDF final. Kandidat dikunci SpatialReal, Simli, MeshLite, bitHuman: jangan ganti API/provider, rotasi key, membeli paket, atau memaksakan sesi BLOCKED. Gunakan semua temuan faktual dan jelaskan perbedaan Eric/Ardi; jangan mengarang skor, harga, metrik atau screenshot LIVE. Buat laporan root serta HTML/PDF baru sesuai target handoff, audit setiap halaman PDF lewat PNG, update jurnal, dan berikan file final untuk saya review. Pertahankan semua aset lama dan keamanan secret. Jangan edit source aplikasi atau menjalankan Git/build/server bersamaan dengan agen lain.

## Pembaruan sumber laporan dan retest4/4 — 30Desember2026

`LAPORAN_PERBANDINGAN_FINAL_LIVE_AVATAR.md` kini sudah memperbarui ringkasan, status, matrix, risiko dan caption MeshLite, serta bukti retestbitHuman. Jadikan revisi Markdown ini dan jurnal sebagai isi baru saat mengekspor PDF; PDF/HTML lama masihsnapshot29Desemberdanbelumdiregenerasi. Janganmengambil tabel lama401dariPDFsebagaihasilbaru.

BitHumanretest: keyvalid, akunactive/Free; SDKmint200tercapai2058mssetelahroute1199ms, tetapiCloud403PLAN_REQUIRED; browseractualjugaPLAN_REQUIREDtanpaAUTH_TIMEOUT,tanpaframe/audio. Ini gateaksesakun,bukansecretbaruatauLLMerror.MeshLiteauth696msPASS,render403/AVATAR_TIMEOUTBLOCKED;dugaankuotabelumterkonfirmasi. Tidakada4/4voicePASS. Baca `docs/qa/bithuman-livekit.md` dan `docs/qa/meshlite-comparison-disposition.md` versi terbaru.
