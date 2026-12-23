"use client";

import { Check, LoaderCircle, Mic, MicOff, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SimliClient } from "simli-client";
import { guardSimliAudioSocket } from "@/lib/simli-audio-guard";

type Status = "connecting" | "listening" | "speaking" | "error";
type Props = { initialMicRequest: Promise<MediaStream>; onClose: () => void };

const labels: Record<Status, string> = {
  connecting: "Connecting",
  listening: "Listening · lip-sync input",
  speaking: "Avatar speaking",
  error: "Error",
};
const prompts = ["Berapa harga sewa Avanza?", "Syarat sewa lepas kunci apa saja?", "Bisa antar ke Bandara Ngurah Rai?"];

export function EasyRentSimliWidget({ initialMicRequest, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const clientRef = useRef<SimliClient | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<Status>("connecting");
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const stopMedia = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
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
    void initialMicRequest.then(async (media) => {
      if (cancelled) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = media;
      const response = await fetch("/api/avatar/session", { method: "POST", signal: controller.signal, cache: "no-store" });
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => ({}));
        const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : "Sesi Simli belum dapat dibuat.";
        media.getTracks().forEach((track) => track.stop());
        throw new Error(message);
      }
      const payload: unknown = await response.json();
      if (!payload || typeof payload !== "object" || !("session" in payload) || !("provider" in payload) || payload.provider !== "simli") {
        media.getTracks().forEach((track) => track.stop());
        throw new Error("Respons sesi Simli tidak valid.");
      }
      const session = payload.session;
      if (!session || typeof session !== "object" || !("sessionToken" in session) || typeof session.sessionToken !== "string") {
        media.getTracks().forEach((track) => track.stop());
        throw new Error("Respons token sesi Simli tidak lengkap.");
      }
      if (cancelled) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      const video = videoRef.current;
      const audio = audioRef.current;
      if (!video || !audio) throw new Error("Elemen media Simli belum siap.");
      const { LogLevel, SimliClient: SimliClientConstructor } = await import("simli-client");
      if (cancelled) {
        media.getTracks().forEach((track) => track.stop());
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
      if (!cancelled) {
        guardSimliAudioSocket(simli);
        for (const track of media.getAudioTracks()) simli.listenToMediastreamTrack(track);
      }
    }).catch((reason: unknown) => {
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
  }, [endSession, initialMicRequest, resumeAvatarAudio, stopMedia]);

  const toggleMic = () => {
    const nextMuted = !muted;
    streamRef.current?.getAudioTracks().forEach((track) => { track.enabled = !nextMuted; });
    setMuted(nextMuted);
  };

  const copyPrompt = async (prompt: string) => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(prompt);
    } catch {
      setError("Clipboard tidak tersedia. Pertanyaan belum dapat disalin.");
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
              <div className={`avatar-status status-${status}`}><span className="status-indicator" />{labels[status]}</div>
            </div>
            <div className="avatar-controls">
              <button className="control-button" type="button" disabled={status === "connecting" || status === "error"} onClick={toggleMic}>{muted ? <MicOff size={15} aria-hidden="true" /> : <Mic size={15} aria-hidden="true" />}{muted ? "Unmute mic" : "Mute mic"}</button>
              <button className="control-button control-end" type="button" onClick={endSession}><X size={15} aria-hidden="true" />Akhiri sesi</button>
            </div>
            {error ? <div className="avatar-error" role="alert"><p>{error}</p></div> : null}
            {audioBlocked ? <div className="avatar-error" role="alert"><p>Suara avatar diblokir browser.</p><button className="audio-retry-button" type="button" onClick={resumeAvatarAudio}>Aktifkan suara avatar</button></div> : null}
            {copied?.startsWith("stream:") ? <p className="simli-measurement" role="status">Klik hingga frame pertama: {copied.slice(7)}.</p> : null}
          </div>
          <div className="avatar-conversation-column">
            <div className="conversation-heading"><div><p className="eyebrow">Simli · streaming avatar</p><h3>Audio to avatar</h3></div></div>
            <div className="transcript-list simli-transcript"><div className="transcript-empty"><span><Mic size={20} aria-hidden="true" /></span><p>Live transcript belum tersedia</p><small>Audio mikrofon menggerakkan lip-sync avatar. Simli belum dihubungkan ke STT, LLM, atau TTS untuk dialog dua arah.</small></div></div>
            <div className="suggestion-area"><p>Contoh pertanyaan Easy Rent · salin untuk alur AI berikutnya</p><div className="suggestion-list">{prompts.map((prompt) => <button className="suggestion-chip" type="button" key={prompt} onClick={() => void copyPrompt(prompt)}><span>{prompt}</span>{copied === prompt ? <Check size={13} aria-label="Tersalin" /> : null}</button>)}</div></div>
          </div>
        </div>
        <footer className="avatar-panel-footer">Simli stream + microphone lip-sync <span>·</span> Conversational duplex backend belum terhubung</footer>
      </section>
    </div>
  );
}
