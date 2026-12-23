"use client";

import { AudioLines, LoaderCircle, Mic, MicOff, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Room } from "livekit-client";

type Status = "connecting" | "listening" | "speaking" | "error";
type Message = { id: string; role: "user" | "agent"; text: string; final: boolean };
type Session = { provider: "beyondpresence"; session: { roomUrl: string; roomToken: string } };

const prompts = ["Berapa harga sewa Avanza?", "Syarat sewa lepas kunci apa saja?", "Bisa antar ke Bandara Ngurah Rai?"];

export function EasyRentBeyondPresenceWidget({ onClose, initialMicRequest }: { onClose: () => void; initialMicRequest: Promise<MediaStream> }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const roomRef = useRef<Room | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micTrackRef = useRef<MediaStreamTrack | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const [status, setStatus] = useState<Status>("connecting");
  const [micAvailable, setMicAvailable] = useState(false);
  const [muted, setMuted] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [connectedInMs, setConnectedInMs] = useState<number | null>(null);

  const release = useCallback(() => {
    requestRef.current?.abort();
    requestRef.current = null;
    const room = roomRef.current;
    roomRef.current = null;
    if (room) {
      room.remoteParticipants.forEach((participant) => {
        participant.trackPublications.forEach((publication) => publication.track?.detach());
      });
      void room.disconnect(true);
    }
    micStreamRef.current?.getTracks().forEach((track) => track.stop());
    micStreamRef.current = null;
    micTrackRef.current = null;
    for (const media of [videoRef.current, audioRef.current]) {
      if (media) {
        media.pause();
        media.srcObject = null;
      }
    }
  }, []);

  const close = useCallback(() => {
    release();
    onClose();
  }, [onClose, release]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    requestRef.current = controller;
    const startedAt = performance.now();

    const start = async () => {
      let stream: MediaStream;
      try {
        stream = await initialMicRequest;
      } catch {
        throw new Error("Izin mikrofon ditolak atau perangkat tidak tersedia. Izinkan mikrofon lalu buka sesi lagi.");
      }
      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      micStreamRef.current = stream;
      const micTrack = stream.getAudioTracks()[0];
      if (!micTrack) throw new Error("Browser tidak menyediakan track mikrofon.");
      micTrackRef.current = micTrack;
      setMicAvailable(true);

      const response = await fetch("/api/avatar/session", { method: "POST", signal: controller.signal, cache: "no-store" });
      const payload: unknown = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string" ? payload.error : "Beyond Presence belum dapat membuat sesi.");
      }
      if (!payload || typeof payload !== "object" || !("provider" in payload) || payload.provider !== "beyondpresence" || !("session" in payload)) {
        throw new Error("Respons sesi Beyond Presence tidak valid.");
      }
      const session = (payload as Session).session;
      if (!session?.roomUrl || !session.roomToken) throw new Error("Detail room LiveKit tidak lengkap.");

      const { Room, RoomEvent, Track } = await import("livekit-client");
      if (cancelled) return;
      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;
      room.on(RoomEvent.TrackSubscribed, (track) => {
        const element = track.kind === Track.Kind.Video ? videoRef.current : track.kind === Track.Kind.Audio ? audioRef.current : null;
        if (!element) return;
        track.attach(element);
        if (element instanceof HTMLAudioElement) {
          void element.play().then(() => setAudioBlocked(false)).catch(() => setAudioBlocked(true));
        }
      });
      room.on(RoomEvent.TrackUnsubscribed, (track) => track.detach());
      room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        if (!cancelled) setStatus(speakers.some((speaker) => !speaker.isLocal) ? "speaking" : "listening");
      });
      room.registerTextStreamHandler("lk.transcription", (reader, participantInfo) => {
        void reader.readAll({ signal: controller.signal }).then((text) => {
          if (cancelled || !text.trim()) return;
          const role: Message["role"] = participantInfo.identity === room.localParticipant.identity ? "user" : "agent";
          setMessages((previous) => [...previous, { id: reader.info.id, role, text: text.trim(), final: true }].slice(-30));
        }).catch(() => undefined);
      });
      room.on(RoomEvent.Disconnected, () => {
        if (!cancelled) setStatus("error");
      });
      await room.connect(session.roomUrl, session.roomToken);
      if (cancelled) return;
      await room.localParticipant.publishTrack(micTrack, { source: Track.Source.Microphone });
      if (!cancelled) {
        setConnectedInMs(Math.round(performance.now() - startedAt));
        setStatus("listening");
      }
    };

    const startTimer = window.setTimeout(() => { void start().catch((reason: unknown) => {
      if (cancelled || (reason instanceof DOMException && reason.name === "AbortError")) return;
      release();
      setStatus("error");
      setError(reason instanceof Error ? reason.message : "Koneksi Beyond Presence gagal.");
    }); }, 0);
    const onPageHide = () => {
      cancelled = true;
      release();
      void initialMicRequest.then((stream) => stream.getTracks().forEach((track) => track.stop()), () => undefined);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      release();
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [close, initialMicRequest, release]);

  const toggleMute = () => {
    const track = micTrackRef.current;
    if (!track) return;
    track.enabled = muted;
    setMuted(!muted);
  };

  const resumeAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = false;
    void audio.play().then(() => setAudioBlocked(false)).catch(() => setAudioBlocked(true));
  };

  const statusText = status === "connecting" ? "Connecting" : status === "speaking" ? "Speaking" : status === "error" ? "Error" : "Listening";

  return (
    <div className="avatar-overlay" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) close(); }}>
      <section className="avatar-panel beyondpresence-panel" role="dialog" aria-modal="true" aria-labelledby="beyondpresence-title">
        <header className="avatar-panel-header">
          <div className="avatar-title-wrap"><span className="avatar-mark"><AudioLines size={18} aria-hidden="true" /></span><div><p className="eyebrow">Benchmark kandidat 4/4 · Beyond Presence</p><h2 id="beyondpresence-title">Easy Rent · Managed Agent</h2></div></div>
          <button className="icon-button avatar-close" type="button" onClick={close} aria-label="Akhiri sesi Beyond Presence"><X size={19} aria-hidden="true" /></button>
        </header>
        <div className="avatar-workspace beyondpresence-workspace">
          <div className="avatar-visual-column">
            <div className="avatar-video-frame beyondpresence-frame">
              <video ref={videoRef} autoPlay playsInline aria-label="Video avatar Beyond Presence" />
              <audio ref={audioRef} autoPlay playsInline aria-label="Suara avatar Beyond Presence" />
              {status === "connecting" || status === "error" ? <div className="avatar-video-placeholder"><span className="avatar-placeholder-orbit">{status === "connecting" ? <LoaderCircle className="spin" size={24} aria-hidden="true" /> : <AudioLines size={24} aria-hidden="true" />}</span><p>{status === "error" ? "Sesi belum tersedia" : "Menghubungkan avatar"}</p><span>Beyond Presence · kandidat 4/4</span></div> : null}
              <div className={`avatar-status status-${status}`}><span className="status-indicator" />{statusText}</div>
            </div>
            <div className="avatar-controls">
              <button className={`control-button ${muted ? "control-muted" : ""}`} type="button" onClick={toggleMute} disabled={!micAvailable || status === "connecting" || status === "error"} aria-label={muted ? "Aktifkan mikrofon" : "Bisukan mikrofon"}>{muted ? <MicOff size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}{muted ? "Unmute mic" : "Mute mic"}</button>
              <button className="control-button control-end" type="button" onClick={close}><X size={15} aria-hidden="true" />Akhiri sesi</button>
            </div>
            {connectedInMs !== null ? <p className="simli-measurement">Room LiveKit terhubung · {connectedInMs / 1000}s sejak mulai.</p> : null}
            {error ? <div className="avatar-error" role="alert"><p>{error}</p></div> : null}
            {audioBlocked ? <div className="avatar-error" role="alert"><p>Suara avatar diblokir browser.</p><button className="audio-retry-button" type="button" onClick={resumeAudio}>Aktifkan suara avatar</button></div> : null}
          </div>
          <div className="avatar-conversation-column">
            <div className="conversation-heading"><div><p className="eyebrow">Beyond Presence</p><h3>Live Transcript</h3></div></div>
            <div className="transcript-list simli-transcript" aria-live="polite">
              {messages.length ? messages.map((message) => <div className="luna-message" key={message.id}><strong>{message.role === "user" ? "Anda" : "Avatar"}</strong><p>{message.text}{message.final ? "" : " …"}</p></div>) : <div className="transcript-empty"><span><AudioLines size={20} aria-hidden="true" /></span><p>Menunggu transcript</p><small>Transcript muncul jika agent menerbitkan track transkripsi LiveKit. Jika kosong, cek percakapan di Beyond Presence Studio.</small></div>}
            </div>
            <div className="suggestion-area"><p>Panduan pertanyaan Easy Rent · ucapkan ke avatar</p><div className="suggestion-list">{prompts.map((item) => <button className="suggestion-chip" type="button" key={item} onClick={() => setPrompt(item)}><span>{item}</span></button>)}</div></div>
            {prompt ? <p className="beyondpresence-prompt" role="status">Ucapkan: “{prompt}” <button type="button" onClick={() => setPrompt(null)}>Tutup</button></p> : null}
          </div>
        </div>
        <footer className="avatar-panel-footer">Sesi suara via LiveKit · sesi ditutup dan track lokal dihentikan saat panel ditutup</footer>
      </section>
    </div>
  );
}
