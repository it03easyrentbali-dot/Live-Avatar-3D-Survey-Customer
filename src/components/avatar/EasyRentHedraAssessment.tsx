"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import Image from "next/image";

type Assessment = {
  setup: { apiKeyConfigured: boolean };
  sources: string[];
  sample: { image: string; audio: string };
  generationAttempt: { estimatedCostUsd: number; audioDurationSeconds: number; date: string };
};

export function EasyRentHedraAssessment({ onClose }: { onClose: () => void }) {
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    void fetch("/api/avatar/hedra/assessment", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => { if (!response.ok) throw new Error("Evaluasi belum dapat dimuat."); return response.json() as Promise<Assessment>; })
      .then(setAssessment)
      .catch(() => { if (!controller.signal.aborted) setError("Evaluasi Hedra belum dapat dimuat. Tutup panel lalu coba lagi."); });
    return () => { controller.abort(); window.removeEventListener("keydown", onKey); };
  }, [onClose]);
  return (
    <div className="avatar-overlay" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="avatar-panel hedra-assessment" role="dialog" aria-modal="true" aria-labelledby="hedra-title">
        <header className="avatar-panel-header">
          <div><p className="eyebrow">Benchmark kandidat 4/4</p><h2 id="hedra-title">Hedra · Kartun perempuan</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Tutup evaluasi Hedra"><X size={20} /></button>
        </header>
        <div className="hedra-assessment-body">
          <p className="hedra-assessment-status">Evaluasi live duplex: BLOCKED</p>
          <p>API Hedra Avatar yang terverifikasi membuat video dari gambar dan audio melalui job asinkron. Belum ada kontrak sesi percakapan suara live yang terverifikasi.</p>
          <p>Video avatar belum dibuat. Lip-sync, gerak hasil generasi, latensi dan interupsi belum diuji.</p>
          {error ? <p role="alert">{error}</p> : assessment ? <>
            <div className="hedra-sample">
              <Image src={assessment.sample.image} width={1500} height={2000} alt="Gambar referensi Ayu, karakter perempuan Easy Rent Bali" />
              <div><h3>Ayu · gambar dan suara referensi</h3><p>Gambar statis dan MP3 dari pengguna. Ini belum video hasil Hedra.</p>
                <audio controls preload="none" src={assessment.sample.audio} aria-label="Preview suara Ayu" />
                <p>Durasi audio: {assessment.generationAttempt.audioDurationSeconds} detik.</p>
                <p role="status">Percobaan {assessment.generationAttempt.date}: Hedra mengembalikan HTTP 402 INSUFFICIENT_BALANCE. Saldo API pada percobaan tersebut US$0; estimasi satu video 540p US${assessment.generationAttempt.estimatedCostUsd}. Tidak ada job yang dibuat.</p>
                <a href="https://www.hedra.com/develop/billing" target="_blank" rel="noreferrer">Buka saldo API Hedra</a>
              </div>
            </div>
            <h3>Persiapan uji video terpisah</h3>
            <ol>
              <li>Buka console Hedra dan buat API key v3 dengan akses yang diperlukan.</li>
              <li>Simpan sebagai <code>HEDRA_API_KEY</code> di <code>.env.local</code>. Status saat ini: <strong>{assessment.setup.apiKeyConfigured ? "terisi; belum divalidasi ke Hedra" : "belum diisi"}</strong>.</li>
              <li>Gambar Ayu dan audio 7,42 detik sudah disiapkan dan berhasil diunggah. Referensi upload sementara perlu diperbarui jika kedaluwarsa.</li>
              <li>Periksa estimasi biaya dan saldo API sebelum membuat job. Uji ini menilai video hasil generasi; percakapan live masih perlu kontrak resmi.</li>
            </ol>
            <p>Panel ini hanya memutar referensi lokal dan tidak memicu job video berbayar. Setelah saldo API tersedia, satu job dapat dicoba ulang. Simli dan provider lain tetap tersedia.</p>
            <h3>Sumber resmi yang diperiksa</h3>
            <ul>{assessment.sources.map((source) => <li key={source}><a href={source} target="_blank" rel="noreferrer">{source}</a></li>)}</ul>
          </> : <p role="status">Memuat evaluasi…</p>}
        </div>
        <footer className="avatar-panel-footer">4/4 kandidat telah masuk evaluasi · penerimaan live belum seluruhnya lulus</footer>
      </section>
    </div>
  );
}
