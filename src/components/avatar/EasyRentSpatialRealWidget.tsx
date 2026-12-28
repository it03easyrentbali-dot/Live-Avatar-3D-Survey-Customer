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
  MessageSquareText,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CREDENTIAL_TEMPLATE_FILE,
  MANDATORY_TEST_QUESTIONS,
  UNIFORM_GREETING,
} from "@/lib/livekit/branch-config";
import type { SpatialRealSessionPayload } from "@/lib/livekit/types";

type ConnectionPhase =
  | "loading"
  | "unconfigured"
  | "ready"
  | "connecting"
  | "live"
  | "error";

type AiActivity = "idle" | "listening" | "thinking" | "speaking";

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

const CONNECTION_BADGE: Record<ConnectionPhase, { label: string; tone: string }> = {
  loading: { label: "LOADING", tone: "connecting" },
  unconfigured: { label: "UNCONFIGURED", tone: "error" },
  ready: { label: "READY", tone: "ready" },
  connecting: { label: "CONNECTING", tone: "connecting" },
  live: { label: "LIVE", tone: "live" },
  error: { label: "ERROR", tone: "error" },
};

const ACTIVITY_LABELS: Record<AiActivity, string> = {
  idle: "Siap mulai",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
};

function describeError(reason: unknown): string {
  if (reason && typeof reason === "object" && "code" in reason && "message" in reason) {
    return `${String((reason as { code: unknown }).code)}: ${String((reason as { message: unknown }).message)}`;
  }
  if (reason instanceof DOMException && reason.name === "NotAllowedError") {
    return "Izin mikrofon ditolak browser. Izinkan akses mikrofon di pengaturan browser lalu ketuk Mulai lagi.";
  }
  if (reason instanceof DOMException && reason.name === "NotFoundError") {
    return "Mikrofon tidak ditemukan. Sambungkan atau aktifkan mikrofon lalu coba lagi.";
  }
  return reason instanceof Error ? reason.message : "Sesi SpatialReal belum dapat dimulai.";
}

function createUnlockedAudioContext(existing?: AudioContext | null): AudioContext | undefined {
  if (typeof window === "undefined") return undefined;
  if (existing && existing.state !== "closed") {
    if (existing.state === "suspended") {
      void existing.resume().catch(() => undefined);
    }
    return existing;
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return undefined;
  try {
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => undefined);
    }
    return ctx;
  } catch {
    return undefined;
  }
}

export function EasyRentSpatialRealWidget({
  onClose,
  initialAudioContext,
}: {
  onClose: () => void;
  initialAudioContext?: AudioContext | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<LiveKitAvatarSession | null>(null);
  const roomCleanupRef = useRef<(() => void) | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(initialAudioContext ?? null);
  const ownsAudioCtxRef = useRef<boolean>(!initialAudioContext);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const mobileTranscriptEndRef = useRef<HTMLDivElement>(null);
  const generationRef = useRef(0);

  const [phase, setPhase] = useState<ConnectionPhase>("loading");
  const [activity, setActivity] = useState<AiActivity>("idle");
  const [sdkState, setSdkState] = useState<SessionState | "loading">("loading");
  const [muted, setMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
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
    setMicLevel(0);

    const active = sessionRef.current;
    sessionRef.current = null;
    if (active) {
      void active
        .end()
        .catch(() => undefined)
        .finally(() => {
          void active.dispose().catch(() => undefined);
        });
    }
  }, [detachRoomListeners]);

  const closeWidget = useCallback(() => {
    releaseSession();
    if (ownsAudioCtxRef.current && audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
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

  // Auto-scroll transcript lists smoothly when messages update
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    if (drawerOpen) {
      mobileTranscriptEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, drawerOpen]);

  // Poll LiveKit localParticipant audioLevel while live for smooth mic meter (zero extra getUserMedia)
  useEffect(() => {
    if (phase !== "live" || muted) {
      return;
    }
    const timer = window.setInterval(() => {
      const room = sessionRef.current?.room;
      const level = room?.localParticipant?.audioLevel ?? 0;
      setMicLevel(Math.min(1, Math.max(0, level * 1.8)));
    }, 90);
    return () => window.clearInterval(timer);
  }, [phase, muted]);

  const attachRoomObservers = useCallback(
    (avatarSession: LiveKitAvatarSession) => {
      detachRoomListeners();
      const room = avatarSession.room;
      if (!room) return;

      const localIdentity = room.localParticipant.identity;
      const avatarIdentity = avatarSession.avatarIdentity;

      const syncAgentState = (participant: Participant) => {
        if (participant.identity === localIdentity) return;
        const agentState = participant.attributes?.["lk.agent.state"];
        if (agentState === "listening") setActivity("listening");
        else if (agentState === "thinking") setActivity("thinking");
        else if (agentState === "speaking") setActivity("speaking");
      };

      for (const remote of room.remoteParticipants.values()) {
        syncAgentState(remote);
      }

      const handleAttributesChanged = (
        _changed: Record<string, string>,
        participant: Participant,
      ) => {
        syncAgentState(participant);
      };

      const handleTranscription = (
        segments: TranscriptionSegment[],
        participant?: Participant,
      ) => {
        const isUser = participant?.identity === localIdentity;
        const role: "user" | "assistant" = isUser ? "user" : "assistant";
        for (const segment of segments) {
          upsertTranscript(segment.id, role, segment.text, segment.final);
        }
        if (segments.length > 0) {
          const last = segments[segments.length - 1];
          if (isUser) {
            setActivity(last?.final ? "thinking" : "listening");
          } else {
            setActivity(last?.final ? "listening" : "speaking");
          }
        }
      };

      const handleSpeakersChanged = (speakers: Participant[]) => {
        const assistantSpeaking = speakers.some(
          (speaker) =>
            speaker.identity === avatarIdentity || speaker.identity !== localIdentity,
        );
        const userSpeaking = speakers.some((speaker) => speaker.identity === localIdentity);
        if (assistantSpeaking) {
          setActivity("speaking");
        } else if (userSpeaking) {
          setActivity("listening");
        } else {
          setActivity((current) => (current === "speaking" ? "listening" : current));
        }
      };

      room.on(RoomEvent.ParticipantAttributesChanged, handleAttributesChanged);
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
          if (role === "user" && isFinal) {
            setActivity("thinking");
          } else if (role === "assistant") {
            setActivity(isFinal ? "listening" : "speaking");
          }
        });
        textStreamRegistered = true;
      } catch {
        // Handler already registered or unsupported in current transport mode
      }

      roomCleanupRef.current = () => {
        room.off(RoomEvent.ParticipantAttributesChanged, handleAttributesChanged);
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

    setPhase("loading");
    setActivity("idle");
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
          setPhase("unconfigured");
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
      if (
        data?.provider !== "spatialreal" ||
        !data.session?.roomToken ||
        !data.session?.sessionToken
      ) {
        throw new Error("Payload sesi SpatialReal tidak lengkap.");
      }

      const container = containerRef.current;
      if (!container) {
        throw new Error("Viewport render SpatialReal belum siap.");
      }

      const { SpatialReal } = await import("@spatialreal/web-sdk");
      if (generation !== generationRef.current) return;

      const audioCtx = createUnlockedAudioContext(audioCtxRef.current);
      if (audioCtx) {
        audioCtxRef.current = audioCtx;
      }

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
        ...(audioCtx ? { audioContext: audioCtx } : {}),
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
          setPhase("ready");
          setActivity("idle");
        } else if (current === "connecting") {
          setPhase("connecting");
        } else if (current === "live") {
          setPhase("live");
          setActivity("listening");
          attachRoomObservers(avatarSession);
        } else if (current === "ending" || current === "disposed") {
          detachRoomListeners();
          setActivity("idle");
        }
      });

      avatarSession.on("error", ({ error: sdkErr }) => {
        if (generation !== generationRef.current) return;
        setPhase("error");
        setActivity("idle");
        setError(`${sdkErr.code}: ${sdkErr.message}`);
      });

      // Per @spatialreal/web-sdk v1.0.0-beta.11 LiveKit contract: do not call reconnect() on stalled
      avatarSession.on("stalled", ({ silentMs }) => {
        if (generation !== generationRef.current) return;
        setNotice(
          `Aliran animasi sempat jeda (${Math.round(silentMs)}ms); sesi otomatis pulih di giliran berikutnya.`,
        );
      });

      setSdkState(avatarSession.state);
      setReadyMs(Math.round(performance.now() - startedAt));
      setPhase("ready");
    } catch (reason: unknown) {
      if (generation !== generationRef.current) return;
      if (reason instanceof DOMException && reason.name === "AbortError") return;
      setPhase("error");
      setActivity("idle");
      setError(describeError(reason));
    }
  }, [attachRoomObservers, detachRoomListeners, releaseSession]);

  useEffect(() => {
    const onPageHide = () => releaseSession();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (drawerOpen) {
          setDrawerOpen(false);
        } else {
          closeWidget();
        }
      }
    };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [closeWidget, drawerOpen, releaseSession]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void initializeAvatar();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      releaseSession();
    };
  }, [initializeAvatar, releaseSession]);

  const startConversation = async () => {
    const active = sessionRef.current;
    if (!active) return;
    setError(null);
    setNotice(null);
    setPhase("connecting");

    // Resume AudioContext synchronously inside user click/tap gesture for Safari iOS & Chrome Android
    const ctx = createUnlockedAudioContext(audioCtxRef.current);
    if (ctx) {
      audioCtxRef.current = ctx;
      if (ctx.state === "suspended") {
        await ctx.resume().catch(() => undefined);
      }
    }

    const connectStartedAt = performance.now();
    try {
      await active.start();
      active.volume = 1;
      if (ctx && ctx.state === "suspended") {
        await ctx.resume().catch(() => undefined);
      }
      setLiveMs(Math.round(performance.now() - connectStartedAt));
      setMuted(active.mic.muted);
      attachRoomObservers(active);
      setPhase("live");
      setActivity("listening");
    } catch (reason: unknown) {
      setPhase("error");
      setActivity("idle");
      setError(describeError(reason));
    }
  };

  const stopConversation = async () => {
    const active = sessionRef.current;
    if (!active) {
      closeWidget();
      return;
    }
    detachRoomListeners();
    setMicLevel(0);
    setActivity("idle");
    try {
      await active.end();
    } catch {
      // Ignore disconnect errors when ending session
    }
    // Prepare a fresh LiveKit room token for the next Mulai click so the agent always rejoins cleanly
    void initializeAvatar();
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
    setActivity("listening");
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

  const latestMessage = useMemo(
    () => (messages.length > 0 ? messages[messages.length - 1] : null),
    [messages],
  );

  const badge = CONNECTION_BADGE[phase];
  const isLive = phase === "live" || sdkState === "live";
  const effectiveMicLevel = isLive && !muted ? micLevel : 0;
  const micBars = [0.22, 0.44, 0.68, 0.88, 1.0];

  return (
    <div
      className="avatar-overlay lk-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeWidget();
      }}
    >
      <section
        className="avatar-panel lk-panel spatialreal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="spatialreal-title"
      >
        {/* Unified Status Header (Desktop + Mobile) */}
        <header className="lk-header">
          <div className="lk-header-brand">
            <span className="avatar-mark lk-header-icon">
              <Sparkles size={17} aria-hidden="true" />
            </span>
            <div className="lk-header-copy">
              <p className="eyebrow">LiveKit 1/4 · feat/livekit-1-spatialreal</p>
              <h2 id="spatialreal-title">
                SpatialReal<span className="lk-title-suffix"> · Easy Rent 3D</span>
              </h2>
            </div>
          </div>

          <div className="lk-header-status">
            <span className={`lk-pill lk-pill-${badge.tone}`} role="status">
              <span className="lk-pill-dot" />
              {badge.label}
            </span>
            <span className={`lk-activity-pill lk-activity-${activity}`}>
              {activity === "thinking" ? (
                <LoaderCircle size={12} className="spin" aria-hidden="true" />
              ) : (
                <AudioLines size={12} aria-hidden="true" />
              )}
              <span>{ACTIVITY_LABELS[activity]}</span>
            </span>
            <button
              className="icon-button lk-close-button"
              type="button"
              onClick={closeWidget}
              aria-label="Akhiri sesi SpatialReal dan tutup"
            >
              <X size={19} aria-hidden="true" />
            </button>
          </div>
        </header>

        {phase === "unconfigured" && unconfigured ? (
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
          <>
            <div className="lk-workspace">
              {/* Primary Visual Stage: Dominant Left on Desktop, 55–65% Top Portrait on Mobile */}
              <div className="lk-stage-column">
                <div className="lk-video-stage spatialreal-frame">
                  <div
                    ref={containerRef}
                    className="spatialreal-canvas-host"
                    aria-label="Viewport 3D Avatar SpatialReal"
                  />

                  {phase === "loading" || phase === "error" ? (
                    <div className="avatar-video-placeholder">
                      <span className="avatar-placeholder-orbit">
                        {phase === "loading" ? (
                          <LoaderCircle className="spin" size={24} aria-hidden="true" />
                        ) : (
                          <AudioLines size={24} aria-hidden="true" />
                        )}
                      </span>
                      <p>
                        {phase === "error"
                          ? "Sesi SpatialReal belum aktif"
                          : "Mengunduh aset 3D SpatialReal"}
                      </p>
                      <span>On-device Gaussian rendering · LiveKit WebRTC</span>
                    </div>
                  ) : null}

                  {/* Compact Mobile Floating Caption Overlay (2-3 lines below face, never obscures avatar) */}
                  <button
                    type="button"
                    className="lk-mobile-caption"
                    onClick={() => setDrawerOpen(true)}
                    aria-label="Buka riwayat live transcript lengkap"
                  >
                    <span className="lk-mobile-caption-role">
                      {latestMessage
                        ? latestMessage.role === "assistant"
                          ? "Asisten Easy Rent"
                          : "Anda"
                        : isLive
                          ? "Live Multilingual · ID / EN / Asing"
                          : "Siap Menyapa"}
                    </span>
                    <span className="lk-mobile-caption-text">
                      {latestMessage
                        ? latestMessage.text
                        : isLive
                          ? `“${UNIFORM_GREETING}” — mulai bicara lewat mikrofon…`
                          : "Ketuk Mulai di bawah untuk mengaktifkan mikrofon & suara avatar."}
                    </span>
                  </button>

                  {readyMs !== null || liveMs !== null ? (
                    <div className="lk-stage-telemetry" role="status">
                      {readyMs !== null ? <span>Load {readyMs}ms</span> : null}
                      {liveMs !== null ? <span>Join {liveMs}ms</span> : null}
                    </div>
                  ) : null}
                </div>

                {notice ? (
                  <p className="protoface-consent lk-inline-notice" role="status">
                    {notice}
                  </p>
                ) : null}

                {error ? (
                  <div className="avatar-error lk-inline-error" role="alert">
                    <p>{error}</p>
                    <button type="button" onClick={() => void initializeAvatar()}>
                      <RotateCcw size={14} aria-hidden="true" /> Muat ulang sesi
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Permanent Desktop Transcript Column (Hidden on Mobile; replaced by Bottom Sheet Drawer) */}
              <aside className="lk-desktop-transcript" aria-label="Live Transcript Desktop">
                <div className="conversation-heading">
                  <div>
                    <p className="eyebrow">LiveKit Multilingual · Deepgram + Luna + ElevenLabs</p>
                    <h3>Live transcript</h3>
                  </div>
                  {isLive ? (
                    <span className="live-listening">
                      <span />
                      Live
                    </span>
                  ) : null}
                </div>

                <div className="spatialreal-greeting-box">
                  <small>SAPAAN PEMBUKA SERAGAM (OTOMATIS)</small>
                  <p>&ldquo;{UNIFORM_GREETING}&rdquo;</p>
                </div>

                <div className="transcript-list lk-transcript-scroll" aria-live="polite" aria-relevant="additions text">
                  {messages.length === 0 ? (
                    <div className="transcript-empty">
                      <span>
                        <AudioLines size={20} aria-hidden="true" />
                      </span>
                      <p>Percakapan LiveKit muncul di sini</p>
                      <small>
                        {isLive
                          ? "Agent bergabung & menyapa otomatis. Bicara dalam Bahasa Indonesia, Inggris, atau bahasa lain."
                          : "Klik Mulai Percakapan di bar kontrol bawah untuk mengaktifkan audio & mikrofon."}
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
                  <div ref={transcriptEndRef} />
                </div>

                <div className="suggestion-area">
                  <p>3 Pertanyaan Uji Wajib (Video Record)</p>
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
              </aside>
            </div>

            {/* Unified Bottom Control Bar (Desktop: full controls + mic level; Mobile: >=48x48 thumb-friendly + safe-area) */}
            <div className="lk-control-bar">
              <div className="lk-mobile-quickstrip">
                <span className="lk-quickstrip-meta">
                  ID / EN / Multibahasa · Deepgram + Luna + ElevenLabs
                </span>
                <button
                  type="button"
                  className="lk-quickstrip-link"
                  onClick={() => setDrawerOpen(true)}
                >
                  Naskah uji →
                </button>
              </div>
              <div className="lk-mic-meter-wrap" aria-label="Indikator level suara mikrofon">
                <span className="lk-mic-meter-label">
                  {isLive ? (muted ? "Mic bisu" : "Level mic") : "Audio siap"}
                </span>
                <div className="lk-mic-bars" aria-hidden="true">
                  {micBars.map((threshold, idx) => {
                    const active = isLive && !muted && effectiveMicLevel >= threshold * 0.45;
                    return (
                      <span
                        key={idx}
                        className={`lk-mic-bar ${active ? "is-active" : ""}`}
                        style={{
                          height: `${Math.round(6 + threshold * 14)}px`,
                        }}
                      />
                    );
                  })}
                </div>
                {roomName ? <span className="lk-room-chip">Room: {roomName}</span> : null}
              </div>

              <div className="lk-control-actions">
                {!isLive ? (
                  <button
                    className="lk-btn lk-btn-primary"
                    type="button"
                    disabled={phase !== "ready"}
                    onClick={() => void startConversation()}
                  >
                    {phase === "connecting" ? (
                      <LoaderCircle size={18} className="spin" aria-hidden="true" />
                    ) : (
                      <Play size={18} aria-hidden="true" />
                    )}
                    <span>{phase === "connecting" ? "Menghubungkan" : "Mulai"}</span>
                  </button>
                ) : (
                  <button
                    className="lk-btn lk-btn-danger"
                    type="button"
                    onClick={() => void stopConversation()}
                  >
                    <Square size={16} aria-hidden="true" />
                    <span>Stop</span>
                  </button>
                )}

                <button
                  className={`lk-btn ${muted ? "lk-btn-muted" : "lk-btn-neutral"}`}
                  type="button"
                  disabled={!isLive}
                  onClick={toggleMute}
                  aria-label={muted ? "Aktifkan mikrofon" : "Bisukan mikrofon"}
                >
                  {muted ? <MicOff size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
                  <span>{muted ? "Unmute" : "Mute"}</span>
                </button>

                <button
                  className="lk-btn lk-btn-neutral"
                  type="button"
                  disabled={!isLive}
                  onClick={interruptAvatar}
                  aria-label="Interupsi pembicaraan avatar"
                  title="Potong pembicaraan avatar (Barge-in)"
                >
                  <Hand size={18} aria-hidden="true" />
                  <span>Interupsi</span>
                </button>

                <button
                  className={`lk-btn lk-btn-neutral lk-btn-transcript-toggle ${drawerOpen ? "is-open" : ""}`}
                  type="button"
                  onClick={() => setDrawerOpen((prev) => !prev)}
                  aria-expanded={drawerOpen}
                  aria-controls="lk-mobile-transcript-drawer"
                >
                  <MessageSquareText size={18} aria-hidden="true" />
                  <span>Transkrip</span>
                  {messages.length > 0 ? (
                    <span className="lk-badge-count">{messages.length}</span>
                  ) : null}
                </button>
              </div>
            </div>

            {/* Mobile Full Transcript Bottom Sheet Drawer */}
            {drawerOpen ? (
              <div
                className="lk-drawer-backdrop"
                role="presentation"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget) setDrawerOpen(false);
                }}
              >
                <div
                  id="lk-mobile-transcript-drawer"
                  className="lk-drawer-sheet"
                  role="dialog"
                  aria-label="Riwayat Live Transcript Lengkap"
                >
                  <div className="lk-drawer-handle" aria-hidden="true" />
                  <div className="lk-drawer-header">
                    <div>
                      <p className="eyebrow">Easy Rent Bali · Multilingual</p>
                      <h3>Riwayat Live Transcript</h3>
                    </div>
                    <button
                      className="icon-button lk-drawer-close"
                      type="button"
                      onClick={() => setDrawerOpen(false)}
                      aria-label="Tutup riwayat transcript"
                    >
                      <X size={18} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="lk-drawer-body">
                    <div className="spatialreal-greeting-box">
                      <small>SAPAAN AWAL OTOMATIS</small>
                      <p>&ldquo;{UNIFORM_GREETING}&rdquo;</p>
                    </div>

                    <div className="transcript-list lk-drawer-messages" aria-live="polite">
                      {messages.length === 0 ? (
                        <div className="transcript-empty">
                          <span>
                            <AudioLines size={19} aria-hidden="true" />
                          </span>
                          <p>Belum ada percakapan</p>
                          <small>
                            Ketuk Mulai pada panel bawah lalu berbicara lewat mikrofon.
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
                            </div>
                            <p>
                              {item.text}
                              {!item.final ? " …" : ""}
                            </p>
                          </article>
                        ))
                      )}
                      <div ref={mobileTranscriptEndRef} />
                    </div>

                    <div className="suggestion-area">
                      <p>Naskah Uji Wajib (ketuk untuk salin)</p>
                      <div className="suggestion-list">
                        {MANDATORY_TEST_QUESTIONS.map((question, index) => (
                          <button
                            className="suggestion-chip lk-mobile-chip"
                            type="button"
                            key={question}
                            onClick={() => void copyPrompt(question)}
                          >
                            <span>
                              {index + 1}. {question}
                            </span>
                            {copiedQuestion === question ? (
                              <Check size={14} aria-label="Tersalin" />
                            ) : (
                              <Copy size={14} aria-label="Salin" />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </>
        )}

        <footer className="avatar-panel-footer lk-desktop-footer">
          SpatialReal LiveKit Plugin (1/4) <span>·</span> Deepgram <code>nova-3 (multi)</code> +{" "}
          <code>gpt-6-luna</code> + ElevenLabs <code>eleven_flash_v2_5</code> <span>·</span>{" "}
          Dual Design Desktop &amp; Mobile
        </footer>
      </section>
    </div>
  );
}
