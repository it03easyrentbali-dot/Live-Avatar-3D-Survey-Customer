"use client";

import { Check, Copy, LoaderCircle, Mic, MicOff, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

type BitHumanSession = { agentCode: string; token: string; sid: string; model: string };
type Status = "idle" | "connecting" | "listening" | "speaking" | "error";

const questions = [
  "Berapa harga sewa Avanza?",
  "Syarat sewa lepas kunci apa saja?",
  "Bisa antar ke Bandara Ngurah Rai?",
];

const labels: Record<Status, string> = {
  idle: "Siap terhubung",
  connecting: "Menghubungkan",
  listening: "Embed siap · status suara privat",
  speaking: "Status provider tidak tersedia",
  error: "Perlu perhatian",
};

export function EasyRentBitHumanWidget({ onClose }: { onClose: () => void }) {
  const [status, setStatus] = useState<Status>("connecting");
  const [session, setSession] = useState<BitHumanSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const endSession = useCallback(() => {
    setSession(null);
    onClose();
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    void fetch("/api/avatar/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fingerprint: crypto.randomUUID() }),
      signal: controller.signal,
    }).then(async (response) => {
      const payload: unknown = await response.json().catch(() => ({}));
      if (!response.ok || !payload || typeof payload !== "object" || !("session" in payload) || !("provider" in payload) || payload.provider !== "bithuman") {
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string" ? payload.error : "Token sesi bitHuman belum dapat dibuat.";
        throw new Error(message);
      }
      const data = payload.session;
      if (!data || typeof data !== "object" || !("agentCode" in data) || typeof data.agentCode !== "string" || !("token" in data) || typeof data.token !== "string" || !("sid" in data) || typeof data.sid !== "string") {
        throw new Error("Respons sesi bitHuman tidak lengkap.");
      }
      if (!cancelled) {
        setSession({ agentCode: data.agentCode, token: data.token, sid: data.sid, model: "model" in data && typeof data.model === "string" ? data.model : "expression-2" });
        setStatus("listening");
      }
    }).catch((reason: unknown) => {
      if (cancelled || (reason instanceof DOMException && reason.name === "AbortError")) return;
      setStatus("error");
      setError(reason instanceof Error ? reason.message : "Sesi bitHuman belum dapat dimulai.");
    });
    const onPageHide = () => controller.abort();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") endSession(); };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelled = true;
      controller.abort();
      setSession(null);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [endSession]);

  const copyQuestion = async (question: string) => {
    try {
      await navigator.clipboard.writeText(question);
      setCopied(question);
      window.setTimeout(() => setCopied(null), 1400);
    } catch {
      setError("Clipboard tidak tersedia. Ucapkan pertanyaan ini langsung di dalam avatar.");
    }
  };

  const embedUrl = session
    ? `https://www.bithuman.ai/embed/${encodeURIComponent(session.agentCode)}?token=${encodeURIComponent(session.token)}`
    : null;

  return (
    <div className="avatar-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) endSession(); }}>
      <section className="avatar-panel bithuman-panel" role="dialog" aria-modal="true" aria-labelledby="bithuman-title">
        <header className="avatar-panel-header">
          <div className="avatar-title-wrap"><span className="avatar-mark"><Mic size={18} aria-hidden="true" /></span><div><p className="eyebrow">Benchmark kandidat 2/4 · bitHuman</p><h2 id="bithuman-title">Kadek · Expression 2</h2></div></div>
          <button className="icon-button avatar-close" type="button" onClick={endSession} aria-label="Akhiri sesi bitHuman dan tutup"><X size={19} aria-hidden="true" /></button>
        </header>
        <div className="avatar-workspace bithuman-workspace">
          <div className="avatar-visual-column">
            <div className="avatar-video-frame bithuman-frame">
              {embedUrl ? <iframe key={session?.sid} title="Avatar bitHuman Kadek" src={embedUrl} allow="microphone *; camera *; autoplay *" allowFullScreen /> : <div className="avatar-video-placeholder"><span className="avatar-placeholder-orbit">{status === "connecting" ? <LoaderCircle className="spin" size={24} aria-hidden="true" /> : <Mic size={24} aria-hidden="true" />}</span><p>{status === "error" ? "Sesi belum tersedia" : "Menyiapkan Kadek"}</p><span>Embed resmi bitHuman</span></div>}
              <div className={`avatar-status status-${status}`}><span className="status-indicator" />{labels[status]}</div>
            </div>
            <div className="avatar-controls">
              <button className="control-button" type="button" disabled title="Kontrol mikrofon berada di dalam embed bitHuman"><MicOff size={15} aria-hidden="true" />Mute tersedia di embed</button>
              <button className="control-button control-end" type="button" onClick={endSession}><X size={15} aria-hidden="true" />Akhiri sesi</button>
            </div>
            {error ? <div className="avatar-error" role="alert"><p>{error}</p></div> : null}
          </div>
          <div className="avatar-conversation-column">
            <div className="conversation-heading"><div><p className="eyebrow">Kadek · bitHuman</p><h3>Live conversation</h3></div></div>
            <div className="transcript-list bithuman-transcript"><div className="transcript-empty"><span><Mic size={20} aria-hidden="true" /></span><p>Transcript tidak tersedia di parent page</p><small>Embed bitHuman berjalan lintas-origin; percakapan audio dilakukan di panel Kadek.</small></div></div>
            <div className="suggestion-area"><p>Salin pertanyaan lalu ucapkan atau tempel di embed</p><div className="suggestion-list">{questions.map((question) => <button className="suggestion-chip" type="button" key={question} onClick={() => void copyQuestion(question)}><span>{question}</span>{copied === question ? <Check size={13} aria-label="Tersalin" /> : <Copy size={13} aria-label="Salin pertanyaan" />}</button>)}</div></div>
          </div>
        </div>
        <footer className="avatar-panel-footer">Kadek · {session?.model ?? "Expression 2"} <span>·</span> Status mic dan transcript tidak diekspos parent iframe</footer>
      </section>
    </div>
  );
}
