"use client";

import type { LiveKitAvatarSession, SessionState } from "@spatialreal/web-sdk";
import { RoomEvent, type Participant, type TranscriptionSegment } from "livekit-client";
import {
  AlertTriangle,
  AudioLines,
  Check,
  Copy,
  Hand,
  LoaderCircle,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CREDENTIAL_TEMPLATE_FILE,
  MANDATORY_TEST_QUESTIONS,
  UNIFORM_GREETING,
} from "@/lib/livekit/branch-config";
import type { SpatialRealSessionPayload } from "@/lib/livekit/types";

type WidgetStatus =
  | "loading"
  | "unconfigured"
  | "ready"
  | "connecting"
  | "listening"
  | "speaking"
  | "error";

type TranscriptItem = {
  id: string;
  role: "user" | "assistant";
  text: string;
  final: boolean;
};

type UnconfiguredDetail = {
  message: string;
  missingCoreEnvVars: string[];
  missingProviderEnvVars: string[];
  missingVoiceEnvVars: string[];
};

const statusLabels: Record<WidgetStatus, string> = {
  loading: "Memuat avatar 3D SpatialReal",
  unconfigured: "PROVIDER_UNCONFIGURED",
  ready: "Avatar siap · klik Mulai Percakapan",
  connecting: "Menghubungkan ke LiveKit room",
  listening: "Live · Mendengarkan",
  speaking: "Asisten berbicara",
  error: "Perlu perhatian",
};

function describeError(reason: unknown): string {
  if (reason && typeof reason === "object" && "code" in reason && "message" in reason) {
    return `${String((reason as { code: unknown }).code)}: ${String((reason as { message: unknown }).message)}`;
  }
  if (reason instanceof DOMException && reason.name === "NotAllowedError") {
    return "Izin mikrofon ditolak browser. Izinkan akses mikrofon lalu klik Mulai Percakapan lagi.";
  }
  if (reason instanceof DOMException && reason.name === "NotFoundError") {
    return "Mikrofon tidak ditemukan. Sambungkan atau aktifkan mikrofon lalu coba lagi.";
  }
  return reason instanceof Error ? reason.message : "Sesi SpatialReal belum dapat dimulai.";
}

export function EasyRentSpatialRealWidget({ onClose }: { onClose: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<LiveKitAvatarSession | null>(null);
  const roomCleanupRef = useRef<(() => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);

  const [status, setStatus] = useState<WidgetStatus>("loading");
  const [sdkState, setSdkState] = useState<SessionState | "loading">("loading");
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [unconfigured, setUnconfigured] = useState<UnconfiguredDetail | null>(null);
  const [roomName, setRoomName] = useState<string | null>(null);
  const [readyMs, setReadyMs] = useState<number | null>(null);
  const [liveMs, setLiveMs] = useState<number | null>(null);
  const [messages, setMessages] = useState<TranscriptItem[]>([]);
  const [copiedQuestion, setCopiedQuestion] = useState<string | null>(null);

  const detachRoomListeners = useCallback(() => {
    roomCleanupRef.current?.();
    roomCleanupRef.current = null;
  }, []);

  const releaseSession = useCallback(() => {
    generationRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    detachRoomListeners();

    const active = sessionRef.current;
    sessionRef.current = null;
    if (active) {
      void active.end().catch(() => undefined).finally(() => {
        void active.dispose().catch(() => undefined);
      });
    }
  }, [detachRoomListeners]);

  const closeWidget = useCallback(() => {
    releaseSession();
    onClose();
  }, [onClose, releaseSession]);

  const upsertTranscript = useCallback(
    (id: string, role: "user" | "assistant", text: string, isFinal: boolean) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      setMessages((current) => {
        const index = current.findIndex((item) => item.id === id);
        if (index === -1) {
          return [...current, { id, role, text: cleaned, final: isFinal }];
        }
        const next = [...current];
        next[index] = { ...next[index], text: cleaned, final: isFinal };
        return next;
      });
    },
    [],
  );

  const attachRoomObservers = useCallback(
    (avatarSession: LiveKitAvatarSession) => {
      detachRoomListeners();
      const room = avatarSession.room;
      if (!room) return;

      const localIdentity = room.localParticipant.identity;
      const avatarIdentity = avatarSession.avatarIdentity;

      const handleTranscription = (
        segments: TranscriptionSegment[],
        participant?: Participant,
      ) => {
        const isUser = participant?.identity === localIdentity;
        const role: "user" | "assistant" = isUser ? "user" : "assistant";
        for (const segment of segments) {
          upsertTranscript(segment.id, role, segment.text, segment.final);
        }
        if (!isUser && segments.length > 0) {
          const last = segments[segments.length - 1];
          setStatus(last?.final ? "listening" : "speaking");
        }
      };

      const handleSpeakersChanged = (speakers: Participant[]) => {
        const assistantSpeaking = speakers.some(
          (speaker) =>
            speaker.identity === avatarIdentity || speaker.identity !== localIdentity,
        );
        setStatus((current) => {
          if (current === "listening" || current === "speaking") {
            return assistantSpeaking ? "speaking" : "listening";
          }
          return current;
        });
      };

      room.on(RoomEvent.TranscriptionReceived, handleTranscription);
      room.on(RoomEvent.ActiveSpeakersChanged, handleSpeakersChanged);

      // LiveKit Agents 1.x text-stream transcription handler (deduplicated by segment id)
      let textStreamRegistered = false;
      try {
        room.registerTextStreamHandler("lk.transcription", async (reader, participantInfo) => {
          const text = await reader.readAll();
          const attrs = reader.info.attributes ?? {};
          const segId = attrs["lk.segment_id"] || reader.info.id || `stream-${Date.now()}`;
          const isFinal = attrs["lk.transcription_final"] !== "false";
          const role: "user" | "assistant" =
            participantInfo.identity === localIdentity ? "user" : "assistant";
          upsertTranscript(segId, role, text, isFinal);
        });
        textStreamRegistered = true;
      } catch {
        // Handler already registered or unsupported in current transport mode
      }

      roomCleanupRef.current = () => {
        room.off(RoomEvent.TranscriptionReceived, handleTranscription);
        room.off(RoomEvent.ActiveSpeakersChanged, handleSpeakersChanged);
        if (textStreamRegistered) {
          try {
            room.unregisterTextStreamHandler("lk.transcription");
          } catch {
            // Ignore cleanup mismatch on disconnected room
          }
        }
      };
    },
    [detachRoomListeners, upsertTranscript],
  );

  const initializeAvatar = useCallback(async () => {
    releaseSession();
    const generation = generationRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("loading");
    setSdkState("loading");
    setError(null);
    setNotice(null);
    setUnconfigured(null);
    setMuted(false);
    setRoomName(null);
    setReadyMs(null);
    setLiveMs(null);
    setMessages([]);

    const startedAt = performance.now();

    try {
      const response = await fetch("/api/livekit/token", {
        method: "POST",
        cache: "no-store",
        signal: controller.signal,
      });

      const payload: unknown = await response.json().catch(() => ({}));
      if (generation !== generationRef.current) return;

      if (!response.ok) {
        if (
          payload &&
          typeof payload === "object" &&
          "code" in payload &&
          payload.code === "PROVIDER_UNCONFIGURED"
        ) {
          const obj = payload as Record<string, unknown>;
          setUnconfigured({
            message:
              typeof obj.error === "string"
                ? obj.error
                : "Kredensial SpatialReal / LiveKit belum lengkap.",
            missingCoreEnvVars: Array.isArray(obj.missingCoreEnvVars)
              ? obj.missingCoreEnvVars.map(String)
              : [],
            missingProviderEnvVars: Array.isArray(obj.missingProviderEnvVars)
              ? obj.missingProviderEnvVars.map(String)
              : [],
            missingVoiceEnvVars: Array.isArray(obj.missingVoiceEnvVars)
              ? obj.missingVoiceEnvVars.map(String)
              : [],
          });
          setStatus("unconfigured");
          return;
        }
        const message =
          payload &&
          typeof payload === "object" &&
          "error" in payload &&
          typeof payload.error === "string"
            ? payload.error
            : `Token server gagal merespons (HTTP ${response.status}).`;
        throw new Error(message);
      }

      const data = payload as SpatialRealSessionPayload;
      if (data?.provider !== "spatialreal" || !data.session?.roomToken || !data.session?.sessionToken) {
        throw new Error("Payload sesi SpatialReal tidak lengkap.");
      }

      const container = containerRef.current;
      if (!container) {
        throw new Error("Viewport render SpatialReal belum siap.");
      }

      const { SpatialReal } = await import("@spatialreal/web-sdk");
      if (generation !== generationRef.current) return;

      const sr = new SpatialReal({
        appId: data.session.appId,
        ...(data.session.environment === "us-west" ? { environment: "us-west" as const } : {}),
      });

      const avatarSession = await sr.createSession({
        avatarId: data.session.avatarId,
        credential: data.session.sessionToken,
        container,
        livekit: {
          url: data.session.url,
          token: data.session.roomToken,
        },
        mic: "required",
        signal: controller.signal,
      });

      if (generation !== generationRef.current) {
        void avatarSession.dispose().catch(() => undefined);
        return;
      }

      sessionRef.current = avatarSession;
      setRoomName(data.session.roomName);

      avatarSession.on("state", ({ current }) => {
        if (generation !== generationRef.current) return;
        setSdkState(current);
        if (current === "idle") {
          setStatus("ready");
        } else if (current === "connecting") {
          setStatus("connecting");
        } else if (current === "live") {
          setStatus("listening");
          attachRoomObservers(avatarSession);
        } else if (current === "ending" || current === "disposed") {
          detachRoomListeners();
        }
      });

      avatarSession.on("error", ({ error: sdkErr }) => {
        if (generation !== generationRef.current) return;
        setStatus("error");
        setError(`${sdkErr.code}: ${sdkErr.message}`);
      });

      // Per @spatialreal/web-sdk v1.0.0-beta.11 LiveKit contract: do not call reconnect() on stalled
      avatarSession.on("stalled", ({ silentMs }) => {
        if (generation !== generationRef.current) return;
        setNotice(`Aliran animasi sempat jeda (${Math.round(silentMs)}ms); sesi otomatis pulih di giliran berikutnya.`);
      });

      setSdkState(avatarSession.state);
      setReadyMs(Math.round(performance.now() - startedAt));
      setStatus("ready");
    } catch (reason: unknown) {
      if (generation !== generationRef.current) return;
      if (reason instanceof DOMException && reason.name === "AbortError") return;
      setStatus("error");
      setError(describeError(reason));
    }
  }, [attachRoomObservers, detachRoomListeners, releaseSession]);

  useEffect(() => {
    const onPageHide = () => releaseSession();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeWidget();
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("keydown", onKeyDown);
    const timer = window.setTimeout(() => {
      void initializeAvatar();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("keydown", onKeyDown);
      releaseSession();
    };
  }, [closeWidget, initializeAvatar, releaseSession]);

  const startConversation = async () => {
    const active = sessionRef.current;
    if (!active) return;
    setError(null);
    setNotice(null);
    setStatus("connecting");
    const connectStartedAt = performance.now();
    try {
      await active.start();
      setLiveMs(Math.round(performance.now() - connectStartedAt));
      setMuted(active.mic.muted);
      attachRoomObservers(active);
      setStatus("listening");
    } catch (reason: unknown) {
      setStatus("error");
      setError(describeError(reason));
    }
  };

  const toggleMute = () => {
    const active = sessionRef.current;
    if (!active || sdkState !== "live") return;
    active.mic.muted = !active.mic.muted;
    setMuted(active.mic.muted);
  };

  const interruptAvatar = () => {
    const active = sessionRef.current;
    if (!active || sdkState !== "live") return;
    active.interrupt();
    setStatus("listening");
  };

  const copyPrompt = async (question: string) => {
    try {
      await navigator.clipboard.writeText(question);
      setCopiedQuestion(question);
      window.setTimeout(() => setCopiedQuestion(null), 1500);
    } catch {
      setNotice("Clipboard tidak tersedia. Ucapkan langsung pertanyaan tersebut ke mikrofon.");
    }
  };

  return (
    <div
      className="avatar-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeWidget();
      }}
    >
      <section
        className="avatar-panel spatialreal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="spatialreal-title"
      >
        <header className="avatar-panel-header">
          <div className="avatar-title-wrap">
            <span className="avatar-mark">
              <Sparkles size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="eyebrow">Evaluasi Final LiveKit 1/4 · Branch feat/livekit-1-spatialreal</p>
              <h2 id="spatialreal-title">SpatialReal · On-Device 3D Avatar</h2>
            </div>
          </div>
          <button
            className="icon-button avatar-close"
            type="button"
            onClick={closeWidget}
            aria-label="Akhiri sesi SpatialReal dan tutup"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        {status === "unconfigured" && unconfigured ? (
          <div className="livekit-unconfigured-card" role="status">
            <div className="livekit-unconfigured-badge">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>PROVIDER_UNCONFIGURED</span>
            </div>
            <h3>Kredensial SpatialReal &amp; LiveKit Belum Lengkap</h3>
            <p>{unconfigured.message}</p>

            <div className="livekit-missing-grid">
              {unconfigured.missingCoreEnvVars.length > 0 ? (
                <div className="livekit-missing-box">
                  <h4>1. LiveKit Cloud (Wajib)</h4>
                  <ul>
                    {unconfigured.missingCoreEnvVars.map((item) => (
                      <li key={item}>
                        <code>{item}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {unconfigured.missingProviderEnvVars.length > 0 ? (
                <div className="livekit-missing-box">
                  <h4>2. SpatialReal Studio (Wajib)</h4>
                  <ul>
                    {unconfigured.missingProviderEnvVars.map((item) => (
                      <li key={item}>
                        <code>{item}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {unconfigured.missingVoiceEnvVars.length > 0 ? (
                <div className="livekit-missing-box">
                  <h4>3. Voice Pipeline (STT / LLM / TTS)</h4>
                  <ul>
                    {unconfigured.missingVoiceEnvVars.map((item) => (
                      <li key={item}>
                        <code>{item}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>

            <div className="livekit-setup-steps">
              <p>
                <strong>Langkah lanjut:</strong> Isi variabel kosong di{" "}
                <code>{CREDENTIAL_TEMPLATE_FILE}</code> (gitignored), lalu jalankan ulang{" "}
                <code>npm run dev</code>. Nilai kredensial akan otomatis disinkronkan ke{" "}
                <code>.env.local</code> dan <code>agent/.env</code>.
              </p>
              <div className="livekit-setup-actions">
                <button
                  className="protoface-start-button"
                  type="button"
                  onClick={() => void initializeAvatar()}
                >
                  <RotateCcw size={14} aria-hidden="true" /> Cek Ulang Status
                </button>
                <button
                  className="control-button control-end"
                  type="button"
                  onClick={closeWidget}
                >
                  <X size={14} aria-hidden="true" /> Tutup
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="avatar-workspace spatialreal-workspace">
            <div className="avatar-visual-column">
              <div className="avatar-video-frame spatialreal-frame">
                <div
                  ref={containerRef}
                  className="spatialreal-canvas-host"
                  aria-label="Viewport 3D Avatar SpatialReal"
                />
                {status === "loading" || status === "error" ? (
                  <div className="avatar-video-placeholder">
                    <span className="avatar-placeholder-orbit">
                      {status === "loading" ? (
                        <LoaderCircle className="spin" size={24} aria-hidden="true" />
                      ) : (
                        <AudioLines size={24} aria-hidden="true" />
                      )}
                    </span>
                    <p>
                      {status === "error"
                        ? "Sesi SpatialReal belum aktif"
                        : "Mengunduh aset 3D SpatialReal"}
                    </p>
                    <span>On-device Gaussian rendering · LiveKit WebRTC</span>
                  </div>
                ) : null}
                <div
                  className={`avatar-status status-${
                    status === "ready" || status === "loading" ? "connecting" : status
                  }`}
                >
                  <span className="status-indicator" />
                  {status === "loading" || status === "connecting" ? (
                    <LoaderCircle size={13} className="spin" aria-hidden="true" />
                  ) : null}
                  {statusLabels[status]}
                </div>
              </div>

              <div className="avatar-controls spatialreal-controls">
                {sdkState !== "live" ? (
                  <button
                    className="protoface-start-button"
                    type="button"
                    disabled={status !== "ready"}
                    onClick={() => void startConversation()}
                  >
                    <Play size={14} aria-hidden="true" /> Mulai Percakapan (Aktifkan Mic)
                  </button>
                ) : (
                  <div className="spatialreal-live-buttons">
                    <button
                      className={`control-button ${muted ? "control-muted" : ""}`}
                      type="button"
                      onClick={toggleMute}
                    >
                      {muted ? <MicOff size={15} aria-hidden="true" /> : <Mic size={15} aria-hidden="true" />}
                      <span>{muted ? "Unmute Mic" : "Mute Mic"}</span>
                    </button>
                    <button
                      className="control-button"
                      type="button"
                      onClick={interruptAvatar}
                      title="Uji interupsi / barge-in"
                    >
                      <Hand size={15} aria-hidden="true" />
                      <span>Interupsi</span>
                    </button>
                  </div>
                )}

                <button
                  className="control-button control-end"
                  type="button"
                  onClick={closeWidget}
                >
                  <X size={15} aria-hidden="true" />
                  <span>Akhiri Sesi</span>
                </button>
              </div>

              {readyMs !== null || liveMs !== null ? (
                <p className="simli-measurement" role="status">
                  {readyMs !== null ? `Avatar ready: ${readyMs}ms` : ""}
                  {readyMs !== null && liveMs !== null ? " · " : ""}
                  {liveMs !== null ? `Room join: ${liveMs}ms` : ""}
                  {roomName ? ` · Room: ${roomName}` : ""}
                </p>
              ) : null}

              {notice ? (
                <p className="protoface-consent" role="status">
                  {notice}
                </p>
              ) : null}

              {error ? (
                <div className="avatar-error" role="alert">
                  <p>{error}</p>
                  <button type="button" onClick={() => void initializeAvatar()}>
                    <RotateCcw size={14} aria-hidden="true" /> Muat ulang sesi
                  </button>
                </div>
              ) : null}
            </div>

            <div className="avatar-conversation-column">
              <div className="conversation-heading">
                <div>
                  <p className="eyebrow">LiveKit Room · SpatialReal</p>
                  <h3>Live transcript</h3>
                </div>
                {sdkState === "live" ? (
                  <span className="live-listening">
                    <span />
                    Live
                  </span>
                ) : null}
              </div>

              <div className="spatialreal-greeting-box">
                <small>SAPAAN PEMBUKA SERAGAM</small>
                <p>&ldquo;{UNIFORM_GREETING}&rdquo;</p>
              </div>

              <div className="transcript-list" aria-live="polite" aria-relevant="additions text">
                {messages.length === 0 ? (
                  <div className="transcript-empty">
                    <span>
                      <AudioLines size={20} aria-hidden="true" />
                    </span>
                    <p>Percakapan LiveKit muncul di sini</p>
                    <small>
                      {sdkState === "live"
                        ? "Agent bergabung ke room dan menyapa otomatis. Mulai bicara lewat mikrofon."
                        : "Klik Mulai Percakapan agar browser mengizinkan audio & mikrofon."}
                    </small>
                  </div>
                ) : (
                  messages.map((item) => (
                    <article
                      className={`transcript-message transcript-${
                        item.role === "assistant" ? "persona" : "user"
                      }`}
                      key={item.id}
                    >
                      <div className="transcript-meta">
                        <span>{item.role === "assistant" ? "Asisten Easy Rent" : "Anda"}</span>
                        {item.role === "assistant" && item.final ? (
                          <span className="transcript-avatar-dot">
                            <Check size={10} aria-hidden="true" />
                          </span>
                        ) : null}
                      </div>
                      <p>
                        {item.text}
                        {!item.final ? " …" : ""}
                      </p>
                    </article>
                  ))
                )}
              </div>

              <div className="suggestion-area">
                <p>3 Pertanyaan Uji Wajib (untuk Video Record)</p>
                <div className="suggestion-list">
                  {MANDATORY_TEST_QUESTIONS.map((question, index) => (
                    <button
                      className="suggestion-chip"
                      type="button"
                      key={question}
                      onClick={() => void copyPrompt(question)}
                    >
                      <span>
                        {index + 1}. {question}
                      </span>
                      {copiedQuestion === question ? (
                        <Check size={13} aria-label="Tersalin" />
                      ) : (
                        <Copy size={13} aria-label="Salin pertanyaan" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        <footer className="avatar-panel-footer">
          SpatialReal LiveKit Plugin (1/4) <span>·</span> Default branch terkunci:{" "}
          <code>feat/livekit-1-spatialreal</code> <span>·</span> Data harga development Easy Rent Bali
        </footer>
      </section>
    </div>
  );
}
