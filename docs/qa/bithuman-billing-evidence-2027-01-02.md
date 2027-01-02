# bitHuman 4/4 — bukti batas paket, 2 Januari 2027

User mengonfirmasi penghentian percobaan bitHuman: akun Free yang diperlihatkan tetap tidak membuka API/SDK. Screenshot Billing bertanggal 2 Januari menunjukkan **Free / Your plan**, teks **“Talk on bithuman.ai. API and SDK from Creator.”**, dan **Creator $20/month** dengan API, SDKs and embeds. Ada banner upgrade yang belum diselesaikan; itu bukan bukti subscription aktif atau pembayaran berhasil.

Ini memperkuat hasil SDK sebelumnya `403 PLAN_REQUIRED`: kendalanya entitlement paket, **bukan bukti token atau kuota trial habis**. Kredit Free pada website tidak sama dengan izin Cloud API/SDK. Tidak ada pembelian, request Cloud baru, atau klaim live avatar berhasil pada pembaruan ini. Jalur `.imx`/self-hosted tidak diuji.

## Bukti untuk PDF Antigravity berikutnya

- Gambar aman lokal: `artifacts/screenshots/bithuman-plan-required-2027-01-02-redacted.png`.
- Sumber: screenshot Billing yang diberikan user, bukan screenshot aplikasi localhost.
- Email pribadi disamarkan; isi tabel paket dipertahankan. Screenshot editor berisi kredensial tidak boleh dipakai di PDF.
- Caption: **“bitHuman Billing, 2 Januari 2027: akun Free membatasi percakapan ke website bitHuman; API/SDK mulai Creator $20/bulan. Bukti gate paket, bukan kelulusan render/voice. Identitas akun disamarkan.”**
- Harga adalah snapshot UI pada tanggal tersebut, perlu verifikasi sebelum PO. Status 4/4 tetap **BLOCKED — API/SDK entitlement**, kualitas render/suara/duplex **NOT TESTED**.

Sertakan gambar dan caption ini saat revisi PDF berikutnya. PDF yang sudah ada tidak diubah pada pencatatan bukti ini. File gambar/jurnal lokal tidak ikut Git; Antigravity harus membuka folder kerja fisik yang sama. Tidak perlu mencoba ulang bitHuman dengan akun lain tanpa entitlement API/SDK resmi.
