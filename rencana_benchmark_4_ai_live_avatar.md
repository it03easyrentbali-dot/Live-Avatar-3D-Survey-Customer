# Benchmark & Evaluasi 4 AI Live Voice Avatar (2 Realistis vs 2 Kartun 3D)

## 1. Konteks & Tujuan (Untuk Review Head of IT)
Dokumen ini merupakan konteks tambahan dan panduan evaluasi **R&D / Proof of Concept (PoC)** fitur **AI Duplex Voice Agent Avatar** untuk asisten pelanggan & survei interaktif Easy Rent Bali.

* **Lingkungan Uji:** Aplikasi web **standalone sandbox** (`Live-Avatar-3D-Survey-Customer` di `localhost:3000`), **terpisah 100% dari sistem produksi/website utama** agar eksperimen aman dan tidak memengaruhi operasional bisnis.
* **Tujuan:** Membandingkan **4 platform AI Live Avatar** secara *apple-to-apple* (2 gaya **Manusia Realistis** dan 2 gaya **Kartun 3D/Disney**) sebelum mengambil keputusan arsitektur dan vendor untuk fase integrasi.
* **Status Saat Ini:** Kandidat #1 (**Anam AI — Realistis**) sudah diintegrasikan dalam sandbox Next.js. Custom LLM `EasyRent Luna` berhasil melewati tes koneksi bawaan Anam Lab dan endpoint lokal berhasil memperoleh session token. Tes browser untuk audio/WebRTC, sapaan, transcript, dan interupsi masih menunggu verifikasi mikrofon di browser pengguna; empat kandidat belum dibandingkan.

---

## 2. Daftar 4 Kandidat Perbandingan (2 Realistis + 2 Kartun 3D)

Pemilihan 3 kandidat sisa dirancang untuk membandingkan **kualitas visual, ekspresi, latensi, dan efisiensi biaya per menit** terhadap baseline Anam AI (tanpa menggunakan avatar WebGL kartun tekstur rendah seperti `TalkingHead`).

| No | Platform | Kategori Visual | Status | Alasan Dipilih untuk Benchmark | Estimasi Biaya / Free Tier |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Anam AI** (`anam_lab`) | **Realistis #1** (Host + Pantai Bali) | **Terintegrasi; tes audio/WebRTC aplikasi menunggu** | Baseline realistis; tes koneksi Custom LLM (`EasyRent Luna`) di Anam Lab sukses. SDK web dan endpoint token telah diintegrasikan di sandbox. | Verifikasi harga dan kuota langsung ke vendor sebelum evaluasi |
| **2** | **Simli** | **Realistis #2** (Host + Pantai Bali) | **To-Do** | Pembanding realistis versi **ultra-hemat** (~10x lebih murah dari Anam di skala besar) dengan streaming WebRTC cepat (via LiveKit/API). | Free 50 min/bln; ~$0.01/min (volume) |
| **3** | **LemonSlice** | **Kartun 3D #1** (Gaya Disney/Pixar, Latar Putih) | **To-Do** | Spesialis animasi karakter non-fotorealistis/kartun dari 1 gambar dengan ekspresi wajah & gestur paling hidup. | Mulai $8/bln; ~$0.16/min |
| **4** | **Ojin** | **Kartun 3D #2** (Gaya 3D Stylized, Latar Putih) | **To-Do** | Pembanding kartun yang menjaga gaya seni (*art-style*) gambar sumber secara presisi tanpa proses *3D rigging* manual. | Usage-based / Custom |

*(Catatan: Untuk menjaga perbandingan tetap adil, kedua kandidat **Realistis** menggunakan foto referensi host pantai yang sama, dan kedua kandidat **Kartun 3D** menggunakan 1 gambar render karakter 3D gaya Disney/Pixar berlatar putih yang sama.)*

---

## 3. Rencana Arsitektur Web Testing (Sandbox Multi-Provider)
Bagian ini adalah rencana fase berikutnya; aplikasi saat ini baru mengimplementasikan kandidat Anam. Agar Head of IT dan tim dapat melakukan review dengan cepat dalam satu halaman web lokal:
1. **Satu Knowledge Base & Prompt:** Keempat avatar menggunakan data harga sewa dan SOP Easy Rent yang sama (`src/data/easyrent-knowledge.ts`) agar yang dibandingkan murni performa avatar & voice-nya.
2. **Mode Switcher / Tab di UI:** Menyediakan 4 tab/pilihan di halaman demo `localhost:3000`:
   * `[1] Anam AI (Realistis — Done)`
   * `[2] Simli (Realistis)`
   * `[3] LemonSlice (Kartun 3D)`
   * `[4] Ojin (Kartun 3D)`
3. **Isolasi Adapter:** Masing-masing provider dipisah dalam komponen/route API tersendiri (`src/app/api/<provider>/...`) sehingga mudah dicopot atau dipilih satu pemenang saat masuk tahap produksi.

### Prinsip Provider Switching Non-Destruktif
* Pertahankan adapter Anam, persona, dan konfigurasi LLM saat kandidat baru ditambahkan.
* Pilihan provider hanya mengarahkan sesi baru ke adapter terkait; jangan menghapus atau menimpa konfigurasi provider lain.
* Gunakan knowledge base dan skenario uji yang sama untuk setiap kandidat.
* Jangan melakukan deployment, migrasi data, atau perubahan pada website/layanan produksi dalam fase benchmark lokal.

---

## 4. Skenario Uji Standar (Standardized QA Script)
Angka biaya pada tabel kandidat merupakan estimasi awal dan harus diverifikasi dari halaman harga resmi sebelum scorecard dipakai untuk keputusan vendor.
Setiap kandidat diuji dengan 4 langkah identik berikut (durasi ~1–2 menit per sesi agar hemat kuota):
1. **Sapaan Pembuka:** Klik mulai sesi $\rightarrow$ ukur waktu sampai video muncul dan avatar menyapa *"Hey selamat datang, apakah ada yang bisa dibantu?"*.
2. **Tanya Harga:** Ucapkan *"Berapa harga sewa Avanza lepas kunci?"* $\rightarrow$ cek akurasi lip-sync Bahasa Indonesia dan jeda respons.
3. **Tanya Alur Sewa:** Ucapkan *"Syarat sewa lepas kunci apa saja?"* $\rightarrow$ cek kewajaran ekspresi wajah saat menjelaskan daftar syarat.
4. **Tes Interupsi (Barge-In):** Potong pembicaraan avatar di tengah kalimat dengan *"Bisa antar ke Bandara Ngurah Rai?"* $\rightarrow$ cek apakah avatar berhenti bicara dengan natural.

---

## 5. Matriks Penilaian (Scorecard Review Head of IT)
*Skala 1 (Kurang) – 5 (Sangat Baik). Diisi setelah seluruh 4 kandidat selesai diuji.*

| Kriteria Evaluasi | Anam AI (Realistis) | Simli (Realistis) | LemonSlice (Kartun) | Ojin (Kartun) |
| :--- | :---: | :---: | :---: | :---: |
| **Kualitas Visual & Anti *Uncanny Valley*** | _/5 | _/5 | _/5 | _/5 |
| **Akurasi Lip-Sync (Bahasa Indonesia)** | _/5 | _/5 | _/5 | _/5 |
| **Kecepatan Respons / Latensi** | _/5 | _/5 | _/5 | _/5 |
| **Kemampuan Interupsi (Full-Duplex)** | _/5 | _/5 | _/5 | _/5 |
| **Efisiensi Biaya Operasional (/menit)** | _/5 | _/5 | _/5 | _/5 |
| **Kemudahan Integrasi ke Stack Easy Rent** | _/5 | _/5 | _/5 | _/5 |
| **Total Skor** | **/30** | **/30** | **/30** | **/30** |

### Rekomendasi Keputusan Akhir (Diisi Setelah Testing)
* **Pemenang Kategori Realistis:** `...`
* **Pemenang Kategori Kartun 3D:** `...`
* **Keputusan Final untuk Fase Integrasi Web Utama:** `...`
