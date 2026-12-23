"use client";

import { LoaderCircle, Mic, MicOff, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SimliClient } from "simli-client";
import { connectSimliStudio } from "@/lib/simli-studio-session";

type Status = "connecting" | "listening" | "speaking" | "error";
type Props = { onClose: () => void };

const labels: Record<Status, string> = {
  connecting: "Connecting",
  listening: "Preview · percakapan belum aktif",
  speaking: "Avatar speaking",
  error: "Error",
};
const prompts = ["Berapa harga sewa Avanza?", "Syarat sewa lepas kunci apa saja?", "Bisa antar ke Bandara Ngurah Rai?"];

export function EasyRentSimliWidget({ onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const clientRef = useRef<SimliClient | null>(null);
  const studioRef = useRef<ReturnType<typeof connectSimliStudio> | null>(null);
  const [studioVoice, setStudioVoice] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [caption, setCaption] = useState("");
  const [status, setStatus] = useState<Status>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const chatControllerRef = useRef<AbortController | null>(null);
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; content: string }>>([]);
  const [question, setQuestion] = useState("");
  const [thinking, setThinking] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const stopMedia = useCallback(() => {
    chatControllerRef.current?.abort();
    chatControllerRef.current = null;
    studioRef.current?.stop();
    studioRef.current = null;
    void clientRef.current?.stop().catch(() => undefined);
    clientRef.current = null;
  }, []);

  const endSession = useCallback(() => {
    stopMedia();
    onClose();
  }, [onClose, stopMedia]);

  const resumeAvatarAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = false;
    audio.volume = 1;
    void audio.play().then(() => {
      setAudioBlocked(false);
    }).catch(() => {
      setAudioBlocked(true);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const startedAt = performance.now();
    const startSession = async () => {
      const response = await fetch("/api/avatar/session", { method: "POST", signal: controller.signal, cache: "no-store" });
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => ({}));
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "Sesi Simli belum dapat dibuat.";
        throw new Error(message);
      }
      const payload: unknown = await response.json();
      if (!payload || typeof payload !== "object" || !("session" in payload) || !("provider" in payload) || payload.provider !== "simli") {
        throw new Error("Respons sesi Simli tidak valid.");
      }
      const session = payload.session;
      if (!session || typeof session !== "object" || !("sessionToken" in session) || typeof session.sessionToken !== "string") {
        throw new Error("Respons token sesi Simli tidak lengkap.");
      }
      if (cancelled) {
        return;
      }
      const video = videoRef.current;
      const audio = audioRef.current;
      if (!video || !audio) throw new Error("Elemen media Simli belum siap.");
      if ("mode" in session && session.mode === "studio") {
        if (!("agentId" in session) || typeof session.agentId !== "string") throw new Error("Agent Studio belum dikonfigurasi.");
        setStudioVoice(true);
        studioRef.current = connectSimliStudio({
          sessionToken: session.sessionToken, agentId: session.agentId, video, audio,
          onStatus: (nextStatus) => { if (!cancelled) setStatus(nextStatus); },
          onCaption: (text) => { if (!cancelled) setCaption(text); },
          onUserCaption: (text) => { if (!cancelled) setMessages((previous) => [...previous, { role: "user", content: text }]); },
          onError: (message) => { if (!cancelled) setError(message); },
          onAudioBlocked: () => { if (!cancelled) setAudioBlocked(true); },
        });
        return;
      }
      const { LogLevel, SimliClient: SimliClientConstructor } = await import("simli-client");
      if (cancelled) {
        return;
      }
      const simli = new SimliClientConstructor(session.sessionToken, video, audio, null, LogLevel.CRITICAL, "livekit");
      clientRef.current = simli;
      simli.on("start", () => {
        if (!cancelled) {
          resumeAvatarAudio();
          setStatus("listening");
          setCopied(`stream:${Math.round(performance.now() - startedAt)}ms`);
        }
      });
      simli.on("speaking", () => { if (!cancelled) setStatus("speaking"); });
      simli.on("silent", () => { if (!cancelled) setStatus("listening"); });
      simli.on("error", () => { if (!cancelled) { setStatus("error"); setError("Simli mengakhiri koneksi avatar. Coba mulai sesi baru."); } });
      await simli.start();
    };
    void startSession().catch((reason: unknown) => {
      if (cancelled || (reason instanceof DOMException && reason.name === "AbortError")) return;
      stopMedia();
      setStatus("error");
      const message = reason instanceof Error ? reason.message : String(reason);
      setError(message.includes("Timed Out")
        ? "Avatar belum merespons tepat waktu. Coba mulai ulang sesi; pastikan jaringan dapat mengakses WebSocket Simli."
        : "Koneksi avatar Simli gagal. Tutup sesi lalu coba lagi.");
    });
    const onPageHide = () => { controller.abort(); stopMedia(); };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") endSession(); };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelled = true;
      controller.abort();
      stopMedia();
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [endSession, resumeAvatarAudio, stopMedia]);

  const askLuna = async (text: string) => {
    if (chatControllerRef.current || !text.trim()) return;
    const input = [...messages, { role: "user" as const, content: text.trim() }].slice(-11);
    const controller = new AbortController();
    chatControllerRef.current = controller;
    setThinking(true);
    setChatError(null);
    setQuestion("");
    try {
      const response = await fetch("/api/avatar/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: input }), signal: controller.signal,
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        throw new Error(payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string" ? payload.error : "Luna belum dapat menjawab.");
      }
      if (!payload || typeof payload !== "object" || !("reply" in payload) || typeof payload.reply !== "string") throw new Error("Jawaban Luna tidak valid.");
      setMessages([...input, { role: "assistant", content: payload.reply }]);
    } catch (reason) {
      if (!controller.signal.aborted) {
        setChatError(reason instanceof Error ? reason.message : "Koneksi Luna gagal.");
        setQuestion(text);
      }
    } finally {
      if (!controller.signal.aborted) setThinking(false);
      if (chatControllerRef.current === controller) chatControllerRef.current = null;
    }
  };

  return (
    <div className="avatar-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) endSession(); }}>
      <section className="avatar-panel simli-panel" role="dialog" aria-modal="true" aria-labelledby="simli-title">
        <header className="avatar-panel-header">
          <div className="avatar-title-wrap"><span className="avatar-mark"><Mic size={18} aria-hidden="true" /></span><div><p className="eyebrow">Benchmark kandidat 3/4 · Simli</p><h2 id="simli-title">Easy Rent · Realistic Male</h2></div></div>
          <button className="icon-button avatar-close" type="button" onClick={endSession} aria-label="Akhiri sesi Simli"><X size={19} aria-hidden="true" /></button>
        </header>
        <div className="avatar-workspace simli-workspace">
          <div className="avatar-visual-column">
            <div className="avatar-video-frame simli-frame">
              <video ref={videoRef} autoPlay playsInline aria-label="Stream avatar Simli" />
              <audio ref={audioRef} autoPlay playsInline muted={false} preload="auto" />
              {status === "connecting" || status === "error" ? <div className="avatar-video-placeholder"><span className="avatar-placeholder-orbit">{status === "connecting" ? <LoaderCircle className="spin" size={24} aria-hidden="true" /> : <Mic size={24} aria-hidden="true" />}</span><p>{status === "error" ? "Sesi belum tersedia" : "Menyiapkan avatar Simli"}</p><span>Realistic Male · kandidat 3/4</span></div> : null}
              <div className={`avatar-status status-${status}`}><span className="status-indicator" />{studioVoice && status === "listening" ? "Listening · Studio voice" : labels[status]}</div>
            </div>
            <div className="avatar-controls">
              {studioVoice ? <button className="control-button" type="button" onClick={() => { studioRef.current?.setMicEnabled(micMuted); setMicMuted(!micMuted); }}>{micMuted ? <MicOff size={15} /> : <Mic size={15} />}{micMuted ? "Unmute mic" : "Mute mic"}</button> : <span className="control-button">Mikrofon tidak digunakan</span>}
              <button className="control-button control-end" type="button" onClick={endSession}><X size={15} aria-hidden="true" />Akhiri sesi</button>
            </div>
            {error ? <div className="avatar-error" role="alert"><p>{error}</p></div> : null}
            {audioBlocked ? <div className="avatar-error" role="alert"><p>Suara avatar diblokir browser.</p><button className="audio-retry-button" type="button" onClick={resumeAvatarAudio}>Aktifkan suara avatar</button></div> : null}
            {copied?.startsWith("stream:") ? <p className="simli-measurement" role="status">Klik hingga frame pertama: {copied.slice(7)}.</p> : null}
          </div>
          <div className="avatar-conversation-column">
            <div className="conversation-heading"><div><p className="eyebrow">Simli · streaming avatar</p><h3>{studioVoice ? "Lukas · Studio voice" : "EasyRent Luna"}</h3></div></div>
            <div className="transcript-list simli-transcript" aria-live="polite" aria-busy={thinking}>
              {messages.length ? messages.map((message, index) => <div className="luna-message" key={index}><strong>{message.role === "user" ? "Anda" : "Luna"}</strong><p>{message.content}</p></div>) : <div className="transcript-empty"><span><Mic size={20} aria-hidden="true" /></span><p>Tanya EasyRent Luna</p><small>{studioVoice ? "Bicara langsung dengan Lukas. Suara dan model mengikuti konfigurasi yang tersimpan di Simli Studio." : "Jawaban tersedia dalam teks. Suara dan percakapan mikrofon belum tersedia."}</small></div>}
              {studioVoice && caption ? <div className="luna-message"><strong>Lukas</strong><p>{caption}</p></div> : null}
              {thinking ? <p role="status">Luna sedang menyiapkan jawaban…</p> : null}
            </div>
            {chatError ? <p role="alert" className="avatar-error">{chatError}</p> : null}
            {!studioVoice ? <form className="luna-form" onSubmit={(event) => { event.preventDefault(); void askLuna(question); }}>
              <label className="sr-only" htmlFor="luna-question">Pertanyaan untuk Luna</label>
              <input id="luna-question" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Tulis pertanyaan sewa mobil…" maxLength={2000} disabled={thinking} />
              <button type="submit" disabled={thinking || !question.trim()}>Kirim</button>
            </form> : null}
            {!studioVoice ? <div className="suggestion-area"><p>Contoh pertanyaan Easy Rent</p><div className="suggestion-list">{prompts.map((prompt) => <button className="suggestion-chip" type="button" key={prompt} disabled={thinking} onClick={() => void askLuna(prompt)}><span>{prompt}</span></button>)}</div></div> : <p>Contoh: Berapa harga sewa Avanza? · Apa syarat sewa? · Bisa antar ke bandara?</p>}
          </div>
        </div>
        <footer className="avatar-panel-footer">{studioVoice ? "Simli Studio · Lukas · Percakapan suara aktif" : "Simli + EasyRent Luna · Jawaban teks aktif; suara AI belum tersedia"}</footer>
      </section>
    </div>
  );
}
