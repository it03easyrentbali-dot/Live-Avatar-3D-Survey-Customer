"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

type Assessment = {
  setup: { apiKeyConfigured: boolean };
  sources: string[];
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
          <p>Video avatar belum dibuat. Kualitas karakter perempuan, lip-sync, suara, latensi dan interupsi belum diuji.</p>
          {error ? <p role="alert">{error}</p> : assessment ? <>
            <h3>Persiapan uji video terpisah</h3>
            <ol>
              <li>Buka console Hedra dan buat API key v3 dengan akses yang diperlukan.</li>
              <li>Simpan sebagai <code>HEDRA_API_KEY</code> di <code>.env.local</code>. Status saat ini: <strong>{assessment.setup.apiKeyConfigured ? "terisi; belum divalidasi ke Hedra" : "belum diisi"}</strong>.</li>
              <li>Siapkan gambar karakter kartun perempuan serta audio suara yang berhak digunakan.</li>
              <li>Periksa estimasi biaya dan saldo API sebelum membuat job. Uji ini menilai video hasil generasi; percakapan live masih perlu kontrak resmi.</li>
            </ol>
            <p>Tidak ada job video atau biaya generasi yang dipicu panel ini. Simli dan provider lain tetap tersedia.</p>
            <h3>Sumber resmi yang diperiksa</h3>
            <ul>{assessment.sources.map((source) => <li key={source}><a href={source} target="_blank" rel="noreferrer">{source}</a></li>)}</ul>
          </> : <p role="status">Memuat evaluasi…</p>}
        </div>
        <footer className="avatar-panel-footer">4/4 kandidat telah masuk evaluasi · penerimaan live belum seluruhnya lulus</footer>
      </section>
    </div>
  );
}
