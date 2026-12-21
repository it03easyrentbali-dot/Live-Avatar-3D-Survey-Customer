"use client";

import {
  AnamEvent,
  createClient,
  type AnamClient,
  type MessageStreamEvent,
} from "@anam-ai/js-sdk";
import {
  AudioLines,
  Check,
  LoaderCircle,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type AvatarStatus = "idle" | "connecting" | "listening" | "speaking" | "error";
type TranscriptMessage = {
  id: string;
  role: "user" | "persona";
  content: string;
  interrupted: boolean;
};

const suggestions = [
  "Berapa harga sewa Avanza?",
  "Syarat sewa lepas kunci apa saja?",
  "Bisa antar ke Bandara Ngurah Rai?",
];

const statusLabels: Record<AvatarStatus, string> = {
  idle: "Siap terhubung",
  connecting: "Menghubungkan",
  listening: "Mendengarkan",
  speaking: "Asisten berbicara",
  error: "Perlu perhatian",
};

export function EasyRentAvatarWidget({
  onClose,
  initialMicRequest,
}: {
  onClose: () => void;
  initialMicRequest: Promise<MediaStream>;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const clientRef = useRef<AnamClient | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const listenerCleanupRef = useRef<Array<() => void>>([]);
  const attemptRef = useRef(0);
  const greetedRef = useRef(false);
  const [status, setStatus] = useState<AvatarStatus>("idle");
  const [muted, setMuted] = useState(false);
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [started, setStarted] = useState(false);

  const release = useCallback(() => {
    attemptRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;

    const client = clientRef.current;
    clientRef.current = null;
    listenerCleanupRef.current.forEach((cleanup) => cleanup());
    listenerCleanupRef.current = [];
    if (client) {
      void client.stopStreaming().catch(() => undefined);
    }

    micStreamRef.current?.getTracks().forEach((track) => track.stop());
    micStreamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const close = useCallback(() => {
    release();
    onClose();
  }, [onClose, release]);

  const startSession = useCallback(async (micRequest?: Promise<MediaStream>) => {
    release();
    const attempt = attemptRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    greetedRef.current = false;
    setStarted(true);
    setMessages([]);
    setError(null);
    setMuted(false);
    setStatus("connecting");

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Browser ini belum menyediakan akses mikrofon. Gunakan Chrome, Edge, atau Safari versi terbaru.");
      }
      const micStream = await (micRequest ?? navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      }));
      if (attempt !== attemptRef.current) {
        micStream.getTracks().forEach((track) => track.stop());
        return;
      }
      micStreamRef.current = micStream;

      const response = await fetch("/api/anam/session-token", {
        method: "POST",
        signal: controller.signal,
      });
      const payload: unknown = await response.json().catch(() => ({}));
      if (attempt !== attemptRef.current) return;
      if (
        !response.ok ||
        !payload ||
        typeof payload !== "object" ||
        !("sessionToken" in payload) ||
        typeof payload.sessionToken !== "string"
      ) {
        const message =
          payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : "Token sesi belum dapat dibuat. Periksa konfigurasi Anam.";
        throw new Error(message);
      }

      const client = createClient(payload.sessionToken);
      clientRef.current = client;
      const onMessage = (event: MessageStreamEvent) => {
        const role = event.role === "persona" ? "persona" : "user";
        setMessages((current) => {
          const index = current.findIndex((message) => message.id === event.id);
          if (index === -1) {
            return [...current, { id: event.id, role, content: event.content, interrupted: event.interrupted }];
          }
          const updated = [...current];
          updated[index] = { ...updated[index], content: updated[index].content + event.content, interrupted: event.interrupted };
          return updated;
        });
        if (role === "persona") setStatus(event.endOfSpeech ? "listening" : "speaking");
      };
      const onUserSpeechStarted = () => setStatus("listening");
      const onUserSpeechEnded = () => setStatus("listening");
      const onVideoPlayStarted = () => {
        setStatus("listening");
        if (greetedRef.current) return;
        greetedRef.current = true;
        void client.talk("Hey selamat datang, apakah ada yang bisa dibantu?").catch((reason: unknown) => {
          setError(reason instanceof Error ? reason.message : "Sapaan belum dapat diputar.");
        });
      };
      const onConnectionClosed = (_reason: unknown, details?: string) => {
        if (clientRef.current !== client) return;
        release();
        setStatus("error");
        setError(details || "Koneksi avatar terputus. Mulai sesi baru untuk mencoba lagi.");
      };
      client.addListener(AnamEvent.MESSAGE_STREAM_EVENT_RECEIVED, onMessage);
      client.addListener(AnamEvent.USER_SPEECH_STARTED, onUserSpeechStarted);
      client.addListener(AnamEvent.USER_SPEECH_ENDED, onUserSpeechEnded);
      client.addListener(AnamEvent.VIDEO_PLAY_STARTED, onVideoPlayStarted);
      client.addListener(AnamEvent.CONNECTION_CLOSED, onConnectionClosed);
      listenerCleanupRef.current = [
        () => client.removeListener(AnamEvent.MESSAGE_STREAM_EVENT_RECEIVED, onMessage),
        () => client.removeListener(AnamEvent.USER_SPEECH_STARTED, onUserSpeechStarted),
        () => client.removeListener(AnamEvent.USER_SPEECH_ENDED, onUserSpeechEnded),
        () => client.removeListener(AnamEvent.VIDEO_PLAY_STARTED, onVideoPlayStarted),
        () => client.removeListener(AnamEvent.CONNECTION_CLOSED, onConnectionClosed),
      ];

      await client.streamToVideoElement("easyrent-anam-video", micStream);
      if (attempt !== attemptRef.current) {
        void client.stopStreaming().catch(() => undefined);
      }
    } catch (reason) {
      if (attempt !== attemptRef.current) return;
      release();
      setStatus("error");
      if (reason instanceof DOMException && reason.name === "NotAllowedError") {
        setError("Izin mikrofon ditolak. Izinkan mikrofon di pengaturan browser, lalu coba lagi.");
      } else if (reason instanceof DOMException && reason.name === "NotFoundError") {
        setError("Mikrofon tidak ditemukan. Sambungkan atau aktifkan mikrofon, lalu coba lagi.");
      } else {
        setError(reason instanceof Error ? reason.message : "Sesi avatar belum dapat dimulai.");
      }
    }
  }, [release]);

  useEffect(() => {
    const handlePageHide = () => release();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("keydown", handleKeyDown);
    const startTimer = window.setTimeout(() => void startSession(initialMicRequest), 0);
    return () => {
      window.clearTimeout(startTimer);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("keydown", handleKeyDown);
      release();
    };
  }, [close, initialMicRequest, release, startSession]);

  const toggleMute = () => {
    const client = clientRef.current;
    if (!client) return;
    const audioState = muted ? client.unmuteInputAudio() : client.muteInputAudio();
    setMuted(audioState.isMuted);
  };

  const sendSuggestion = (suggestion: string) => {
    const client = clientRef.current;
    if (!client?.isStreaming()) return;
    setMessages((current) => [
      ...current,
      { id: `local-${crypto.randomUUID()}`, role: "user", content: suggestion, interrupted: false },
    ]);
    client.sendUserMessage(suggestion);
  };

  return (
    <div className="avatar-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <section className="avatar-panel" aria-labelledby="avatar-title" role="dialog" aria-modal="true">
        <div className="avatar-panel-header">
          <div className="avatar-title-wrap">
            <span className="avatar-mark"><AudioLines size={18} aria-hidden="true" /></span>
            <div>
              <p className="eyebrow">Easy Rent Bali</p>
              <h2 id="avatar-title">Asisten suara</h2>
            </div>
          </div>
          <button className="icon-button avatar-close" type="button" onClick={close} aria-label="Akhiri sesi dan tutup">
            <X size={19} aria-hidden="true" />
          </button>
        </div>

        <div className="avatar-workspace">
          <div className="avatar-visual-column">
            <div className="avatar-video-frame">
              <video
                id="easyrent-anam-video"
                ref={videoRef}
                autoPlay
                playsInline
                aria-label="Video avatar asisten Easy Rent"
              />
              {!started || status === "connecting" ? (
                <div className="avatar-video-placeholder">
                  <span className="avatar-placeholder-orbit"><AudioLines size={24} aria-hidden="true" /></span>
                  <p>{status === "connecting" ? "Menyiapkan percakapan" : "Asisten Easy Rent"}</p>
                  <span>Video avatar akan tampil di sini</span>
                </div>
              ) : null}
              <div className={`avatar-status status-${status}`}>
                <span className="status-indicator" />
                {status === "connecting" ? <LoaderCircle size={14} className="spin" aria-hidden="true" /> : null}
                {statusLabels[status]}
              </div>
            </div>
            <div className="avatar-controls">
              <button className={`control-button ${muted ? "control-muted" : ""}`} type="button" onClick={toggleMute} disabled={status !== "listening" && status !== "speaking"} aria-label={muted ? "Aktifkan mikrofon" : "Bisukan mikrofon"} title={muted ? "Aktifkan mikrofon" : "Bisukan mikrofon"}>
                {muted ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
                <span>{muted ? "Mikrofon mati" : "Mikrofon aktif"}</span>
              </button>
              <button className="control-button control-end" type="button" onClick={close}>
                <X size={17} aria-hidden="true" />
                <span>Akhiri sesi</span>
              </button>
            </div>
            {error ? (
              <div className="avatar-error" role="alert">
                <p>{error}</p>
                <button type="button" onClick={() => void startSession()}><RotateCcw size={14} aria-hidden="true" /> Coba lagi</button>
              </div>
            ) : null}
          </div>

          <div className="avatar-conversation-column">
            <div className="conversation-heading">
              <div>
                <p className="eyebrow">Percakapan</p>
                <h3>Live transcript</h3>
              </div>
              {status === "listening" ? <span className="live-listening"><span />Live</span> : null}
            </div>
            <div className="transcript-list" aria-live="polite" aria-relevant="additions text">
              {messages.length === 0 ? (
                <div className="transcript-empty">
                  <span><AudioLines size={20} aria-hidden="true" /></span>
                  <p>Percakapan muncul di sini</p>
                  <small>{status === "connecting" ? "Sambungan sedang disiapkan" : "Mulai bicara saat asisten siap"}</small>
                </div>
              ) : messages.map((message) => (
                <article className={`transcript-message transcript-${message.role}`} key={message.id}>
                  <div className="transcript-meta">
                    <span>{message.role === "persona" ? "Asisten Easy Rent" : "Anda"}</span>
                    {message.role === "persona" ? <span className="transcript-avatar-dot"><Check size={10} aria-hidden="true" /></span> : null}
                  </div>
                  <p>{message.content}{message.interrupted ? " ..." : ""}</p>
                </article>
              ))}
            </div>
            <div className="suggestion-area">
              <p>Coba tanyakan</p>
              <div className="suggestion-list">
                {suggestions.map((suggestion) => (
                  <button className="suggestion-chip" type="button" key={suggestion} onClick={() => sendSuggestion(suggestion)} disabled={status === "connecting" || status === "error"}>
                    <span>{suggestion}</span><Send size={13} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="avatar-panel-footer">Sesi percakapan terenkripsi oleh Anam AI <span>·</span> Data harga development</div>
      </section>
    </div>
  );
}
