// DEVELOPMENT PLACEHOLDERS ONLY. Replace with approved Easy Rent Bali prices and SOP.
export const easyrentKnowledge = {
  notice:
    "Seluruh tarif dan rincian di bawah ini adalah data placeholder untuk development, bukan penawaran resmi Easy Rent Bali.",
  vehicles: [
    { category: "City car", models: ["Honda Brio", "Toyota Agya"], selfDrivePerDay: 250_000, withDriverFuelPerDay: 650_000 },
    { category: "MPV", models: ["Toyota Avanza", "Mitsubishi Xpander"], selfDrivePerDay: 350_000, withDriverFuelPerDay: 850_000 },
    { category: "Premium MPV", models: ["Toyota Innova Zenix"], selfDrivePerDay: 850_000, withDriverFuelPerDay: 1_250_000 },
    { category: "SUV", models: ["Toyota Fortuner", "Mitsubishi Pajero Sport"], selfDrivePerDay: 950_000, withDriverFuelPerDay: 1_500_000 },
    { category: "Van", models: ["Toyota Hiace Commuter"], selfDrivePerDay: null, withDriverFuelPerDay: 1_650_000 },
  ],
  delivery: {
    airportNgurahRai: { price: 100_000, note: "sekali antar atau jemput, titik temu mengikuti konfirmasi" },
    hotel: { southBali: 100_000, otherAreas: null, note: "area di luar Bali Selatan perlu konfirmasi" },
  },
  rentalProcess: [
    "Pilih unit dan jenis sewa (lepas kunci atau dengan sopir).",
    "Sampaikan tanggal, durasi, lokasi serah terima, dan kebutuhan antar-jemput.",
    "Tim mengonfirmasi ketersediaan unit, rincian tarif, dan jadwal.",
    "Verifikasi dokumen: WNI menyiapkan KTP dan SIM A; WNA menyiapkan paspor dan SIM internasional yang berlaku untuk sewa lepas kunci.",
    "Pembayaran dan deposit mengikuti ketentuan yang dikonfirmasi tim sebelum booking diselesaikan.",
    "Mobil diserahterimakan setelah pemeriksaan kondisi; saat pengembalian lakukan pemeriksaan bersama sesuai jadwal.",
  ],
  documentNotes: [
    "Syarat dokumen dan deposit dapat berbeda menurut unit dan penyewa; jangan menjanjikan persetujuan otomatis.",
    "Untuk layanan dengan sopir, jangan menyatakan SIM pelanggan diperlukan kecuali pelanggan juga menyewa lepas kunci.",
  ],
} as const;

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}
