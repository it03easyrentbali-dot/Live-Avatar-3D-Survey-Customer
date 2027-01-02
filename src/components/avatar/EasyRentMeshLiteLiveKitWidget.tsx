"use client";

import {
  Room,
  RoomEvent,
  type Participant,
  type TranscriptionSegment,
} from "livekit-client";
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
  SendHorizontal,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CREDENTIAL_TEMPLATE_FILE,
  MANDATORY_TEST_QUESTIONS,
  UNIFORM_GREETING,
} from "@/lib/livekit/branch-config";
import type { MeshLiteLiveKitSessionPayload } from "@/lib/livekit/types";
import { armMeshLiteStartupDeadline, createMeshLiteTokenSource, describeMeshLiteMediaFailure, loadMeshLite, MESHLITE_SERVER, type MeshLiteAvatar, type MeshLiteLink } from "@/lib/livekit/meshlite-client";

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
  if (reason instanceof DOMException && reason.name === "NotAllowedError") {
    return "Izin mikrofon ditolak browser. Izinkan akses mikrofon di pengaturan browser lalu ketuk Mulai lagi.";
  }
  if (reason instanceof DOMException && reason.name === "NotFoundError") {
    return "Mikrofon tidak ditemukan. Sambungkan atau aktifkan mikrofon lalu coba lagi.";
  }
  return reason instanceof Error ? reason.message : "Sesi MeshLite LiveKit belum dapat dimulai.";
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

export function EasyRentMeshLiteLiveKitWidget({
  onClose,
  initialAudioContext,
}: {
  onClose: () => void;
  initialAudioContext?: AudioContext | null;
}) {
  const mediaHostRef = useRef<HTMLDivElement>(null);
  const avatarRef = useRef<MeshLiteAvatar | null>(null);
  const linkRef = useRef<MeshLiteLink | null>(null);
  const mediaAbortRef = useRef<AbortController | null>(null);
  const roomRef = useRef<Room | null>(null);
  const playbackActiveRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(initialAudioContext ?? null);
  const ownsAudioCtxRef = useRef<boolean>(!initialAudioContext);
  const meterCleanupRef = useRef<(() => void) | null>(null);
  const sessionInfoRef = useRef<MeshLiteLiveKitSessionPayload["session"] | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const mobileTranscriptEndRef = useRef<HTMLDivElement>(null);
  const generationRef = useRef(0);
  const promptSeqRef = useRef(0);

  const [phase, setPhase] = useState<ConnectionPhase>("loading");
  const [activity, setActivity] = useState<AiActivity>("idle");
  const [muted, setMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [unconfigured, setUnconfigured] = useState<UnconfiguredDetail | null>(null);
  const [roomName, setRoomName] = useState<string | null>(null);
  const [joinMs, setJoinMs] = useState<number | null>(null);
  const [videoMs, setVideoMs] = useState<number | null>(null);
  const [messages, setMessages] = useState<TranscriptItem[]>([]);
  const [sendingQuestion, setSendingQuestion] = useState<string | null>(null);
  const [sentQuestion, setSentQuestion] = useState<string | null>(null);

  const stopMicMeter = useCallback(() => {
    meterCleanupRef.current?.();
    meterCleanupRef.current = null;
    setMicLevel(0);
  }, []);

  const detachRemoteTracks = useCallback(() => {
    mediaAbortRef.current?.abort();
    mediaAbortRef.current = null;
    linkRef.current?.detach("user_end");
    linkRef.current = null;
    avatarRef.current?.unmount();
    avatarRef.current = null;
    playbackActiveRef.current = false;
    setHasRemoteVideo(false);
  }, []);

  const releaseRoom = useCallback(() => {
    generationRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    stopMicMeter();
    detachRemoteTracks();

    const activeRoom = roomRef.current;
    roomRef.current = null;
    if (activeRoom) {
      try {
        activeRoom.unregisterTextStreamHandler("lk.transcription");
      } catch {
        // Ignore if not registered
      }
      activeRoom.removeAllListeners();
      void activeRoom.disconnect().catch(() => undefined);
    }
  }, [detachRemoteTracks, stopMicMeter]);

  const closeWidget = useCallback(() => {
    releaseRoom();
    if (ownsAudioCtxRef.current && audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    onClose();
  }, [onClose, releaseRoom]);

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

  // Start real-time Web Audio AnalyserNode meter on the published LiveKit microphone track (zero extra getUserMedia)
  const startLocalMicMeter = useCallback(
    (room: Room) => {
      stopMicMeter();
      const ctx = createUnlockedAudioContext(audioCtxRef.current);
      if (!ctx) return;
      audioCtxRef.current = ctx;

      const micPub = [...room.localParticipant.audioTrackPublications.values()].find(
        (pub) => pub.track?.mediaStreamTrack?.readyState === "live",
      );
      const mediaTrack = micPub?.track?.mediaStreamTrack;
      if (!mediaTrack) return;

      try {
        const stream = new MediaStream([mediaTrack]);
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.65;
        source.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        const timer = window.setInterval(() => {
          if (roomRef.current !== room) return;
          analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i += 1) {
            const norm = (data[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / data.length);
          setMicLevel(Math.min(1, rms * 6.5));
        }, 80);

        meterCleanupRef.current = () => {
          window.clearInterval(timer);
          try {
            source.disconnect();
            analyser.disconnect();
          } catch {
            // Ignore cleanup errors
          }
        };
      } catch {
        // Fallback silently if Web Audio graph unavailable
      }
    },
    [stopMicMeter],
  );

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    if (drawerOpen) {
      mobileTranscriptEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, drawerOpen]);

  const prepareSession = useCallback(async () => {
    releaseRoom();
    const generation = generationRef.current;
    const controller = new AbortController();
    abortRef.current = controller;

    setPhase("loading");
    setActivity("idle");
    setError(null);
    setNotice(null);
    setUnconfigured(null);
    setAudioBlocked(false);
    setMuted(false);
    setRoomName(null);
    setJoinMs(null);
    setVideoMs(null);
    setMessages([]);
    sessionInfoRef.current = null;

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
                : "Kredensial MeshLite / LiveKit belum lengkap.",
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

      const data = payload as MeshLiteLiveKitSessionPayload;
      if (data?.provider !== "meshlite" || !data.session?.roomToken || !data.session?.url) {
        throw new Error("Payload sesi MeshLite LiveKit tidak lengkap.");
      }

      sessionInfoRef.current = data.session;
      setRoomName(data.session.roomName);
      setPhase("ready");
    } catch (reason: unknown) {
      if (generation !== generationRef.current) return;
      if (reason instanceof DOMException && reason.name === "AbortError") return;
      setPhase("error");
      setActivity("idle");
      setError(describeError(reason));
    }
  }, [releaseRoom]);

  useEffect(() => {
    const onPageHide = () => releaseRoom();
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
  }, [closeWidget, drawerOpen, releaseRoom]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void prepareSession();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      releaseRoom();
    };
  }, [prepareSession, releaseRoom]);

  const resumeBlockedAudio = async () => {
    const ctx = createUnlockedAudioContext(audioCtxRef.current);
    if (ctx && ctx.state === "suspended") {
      await ctx.resume().catch(() => undefined);
    }
    if (roomRef.current) {
      await roomRef.current.startAudio().catch(() => undefined);
    }
    await linkRef.current?.resumeAudio().catch(() => undefined);
    setAudioBlocked(false);
  };

  const startConversation = async () => {
    const info = sessionInfoRef.current;
    if (!info) return;

    const generation = generationRef.current;
    setError(null);
    setNotice(null);
    setAudioBlocked(false);
    setPhase("connecting");

    // Unlock AudioContext synchronously inside user click/tap gesture for Safari iOS & Chrome Android
    const ctx = createUnlockedAudioContext(audioCtxRef.current);
    if (ctx) {
      audioCtxRef.current = ctx;
      if (ctx.state === "suspended") {
        await ctx.resume().catch(() => undefined);
      }
    }

    const startedAt = performance.now();
    const room = new Room({
      adaptiveStream: false,
      dynacast: true,
    });
    roomRef.current = room;

    const syncAgentState = (participant: Participant) => {
      if (participant.identity === room.localParticipant.identity) return;
      const agentState = participant.attributes?.["lk.agent.state"];
      if (agentState === "listening" && !playbackActiveRef.current) setActivity("listening");
      else if (agentState === "thinking") setActivity("thinking");
      else if (agentState === "speaking") setActivity("speaking");
    };

    room.on(RoomEvent.ParticipantAttributesChanged, (_changed, participant) => {
      if (generation !== generationRef.current) return;
      syncAgentState(participant);
    });

    room.on(
      RoomEvent.TranscriptionReceived,
      (segments: TranscriptionSegment[], participant?: Participant) => {
        if (generation !== generationRef.current) return;
        const isUser = participant?.identity === room.localParticipant.identity;
        const role: "user" | "assistant" = isUser ? "user" : "assistant";
        for (const segment of segments) {
          upsertTranscript(segment.id, role, segment.text, segment.final);
        }
        if (segments.length > 0) {
          const last = segments[segments.length - 1];
          if (isUser) {
            setActivity(last?.final ? "thinking" : "listening");
          } else {
            setActivity(last?.final && !playbackActiveRef.current ? "listening" : "speaking");
          }
        }
      },
    );

    room.on(RoomEvent.AudioPlaybackStatusChanged, () => {
      if (generation !== generationRef.current) return;
      setAudioBlocked(!room.canPlaybackAudio);
    });

    room.on(RoomEvent.Disconnected, () => {
      if (generation !== generationRef.current) return;
      stopMicMeter();
      detachRemoteTracks();
      setActivity("idle");
      setPhase((current) => (current === "live" || current === "connecting" ? "ready" : current));
    });

    try {
      room.registerTextStreamHandler("lk.transcription", async (reader, participantInfo) => {
        if (generation !== generationRef.current) return;
        const text = await reader.readAll();
        const attrs = reader.info.attributes ?? {};
        const segId = attrs["lk.segment_id"] || reader.info.id || `stream-${Date.now()}`;
        const isFinal = attrs["lk.transcription_final"] !== "false";
        const role: "user" | "assistant" =
          participantInfo.identity === room.localParticipant.identity ? "user" : "assistant";
        upsertTranscript(segId, role, text, isFinal);
        if (role === "user" && isFinal) {
          setActivity("thinking");
        } else if (role === "assistant") {
          setActivity(isFinal && !playbackActiveRef.current ? "listening" : "speaking");
        }
      });
    } catch {
      // Ignore if stream handler already attached
    }

    try {
      if (info.publicOrigin.replace(/\/$/, "") !== window.location.origin) {
        throw new Error("Origin browser berbeda dari MESHLITE_PUBLIC_ORIGIN. Buka URL localhost yang dikonfigurasi.");
      }
      const sdk = await loadMeshLite();
      if (generation !== generationRef.current || !mediaHostRef.current) return;
      const mediaAbort = new AbortController();
      mediaAbortRef.current = mediaAbort;
      const current = () => generation === generationRef.current;
      const failSession = (message: string) => {
        if (!current()) return;
        // Invalidate this generation before teardown emits more SDK events.
        releaseRoom();
        setPhase("error"); setActivity("idle");
        setNotice(null); setError(message);
      };
      const tokens = createMeshLiteTokenSource(room, mediaAbort.signal, failSession);
      let authenticated = false;
      let pendingMediaFailure: string | null = null;
      const cancelDeadline = armMeshLiteStartupDeadline(mediaAbort.signal, () => {
        failSession(authenticated
          ? "Autentikasi MeshLite berhasil, tetapi wajah belum aktif setelah 60 detik (RENDER_TIMEOUT). Sesi dihentikan untuk menghemat kuota. Periksa respons dokumen iframe dan kebijakan embed vendor; timeout ini bukan bukti key salah atau kuota habis."
          : "Startup MeshLite belum selesai setelah 60 detik (STARTUP_TIMEOUT). Sesi dihentikan; periksa koneksi worker dan autentikasi sebelum mencoba lagi.");
      });
      const avatar = sdk.mount({
        container: mediaHostRef.current, avatar: info.avatarId,
        server: MESHLITE_SERVER,
        publishableKey: info.publishableKey,
        sessionToken: tokens.forAvatar,
        audio: "livekit", locale: "en", captions: "off", controls: "external",
        languageControl: "external", appearance: "seamless", background: "opaque",
        newSession: true,
      });
      avatarRef.current = avatar;
      const link = avatar.attachLiveKit(room, { fallback: false });
      linkRef.current = link;
      link.on("ready", () => {
        if (!current()) return;
        cancelDeadline();
        setHasRemoteVideo(true);
        setPhase("live");
        setVideoMs((prev) => prev ?? Math.round(performance.now() - startedAt));
      });
      link.on("started", () => { if (current()) { playbackActiveRef.current = true; setActivity("speaking"); } });
      link.on("finished", () => { if (current()) { playbackActiveRef.current = false; setActivity("listening"); } });
      link.on("audio-blocked", () => { if (current()) setAudioBlocked(true); });
      link.on("failed", (detail) => {
        if (!current()) return;
        pendingMediaFailure = describeMeshLiteMediaFailure(detail);
        // A blocked iframe can fail before the official auth RPC replies. Keep
        // its error until preflight completes so it can't hide a precise 401.
        if (authenticated) failSession(pendingMediaFailure);
      });
      avatar.on("error", () => {
        if (!current()) return;
        setNotice("SDK MeshLite melaporkan kendala. Periksa jaringan, origin dan paket embed.");
      });
      await room.connect(info.url, info.roomToken);
      if (generation !== generationRef.current) {
        void room.disconnect().catch(() => undefined);
        return;
      }

      setJoinMs(Math.round(performance.now() - startedAt));
      await room.startAudio().catch(() => {
        setAudioBlocked(true);
      });
      if (!current()) return;
      await room.localParticipant.setMicrophoneEnabled(true, {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      });
      if (!current()) return;
      // Publish the mic first: the installed Python RTC waits for an ACTIVE
      // visitor before registering its RPC handler. Then check the shared
      // handoff, even if an embed challenge blocked the SDK callback.
      await tokens.initial();
      if (!current()) return;
      authenticated = true;
      if (pendingMediaFailure) {
        failSession(pendingMediaFailure);
        return;
      }

      for (const remote of room.remoteParticipants.values()) {
        syncAgentState(remote);
      }

      startLocalMicMeter(room);
      setMuted(false);
      setActivity("listening");
    } catch (reason: unknown) {
      if (generation !== generationRef.current) return;
      releaseRoom();
      setPhase("error");
      setActivity("idle");
      setError(describeError(reason));
    }
  };

  const stopConversation = async () => {
    releaseRoom();
    setActivity("idle");
    void prepareSession();
  };

  const toggleMute = async () => {
    const room = roomRef.current;
    if (!room || phase !== "live") return;
    const nextMuted = !muted;
    try {
      await room.localParticipant.setMicrophoneEnabled(!nextMuted, {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      });
      setMuted(nextMuted);
    } catch (reason: unknown) {
      setNotice(describeError(reason));
    }
  };

  const interruptAvatar = () => {
    const room = roomRef.current;
    if (!room || phase !== "live") return;
    const bytes = new TextEncoder().encode(JSON.stringify({ type: "interrupt" }));
    void room.localParticipant.publishData(bytes, { reliable: true }).catch(() => undefined);
    setActivity("listening");
  };

  const sendTemplatePrompt = async (question: string) => {
    const room = roomRef.current;
    if (!room || phase !== "live") {
      try {
        await navigator.clipboard.writeText(question);
        setSentQuestion(question);
        window.setTimeout(() => setSentQuestion(null), 1500);
        setNotice(
          "Pertanyaan disalin. Klik Mulai di bawah terlebih dahulu agar klik template langsung dikirim ke avatar.",
        );
      } catch {
        setNotice("Klik Mulai di bawah terlebih dahulu untuk mengirim pertanyaan ke avatar.");
      }
      return;
    }

    if (sendingQuestion) return;

    setNotice(null);
    setSendingQuestion(question);
    try {
      const ctx = createUnlockedAudioContext(audioCtxRef.current);
      if (ctx) {
        audioCtxRef.current = ctx;
        if (ctx.state === "suspended") {
          await ctx.resume().catch(() => undefined);
        }
      }
      await room.startAudio().catch(() => {
        setAudioBlocked(true);
      });

      const streamInfo = await room.localParticipant.sendText(question, { topic: "lk.chat" });
      promptSeqRef.current += 1;
      const messageId = streamInfo?.id ? `prompt-${streamInfo.id}` : `prompt-${promptSeqRef.current}`;
      upsertTranscript(messageId, "user", question, true);
      setActivity("thinking");
      setSentQuestion(question);
      if (drawerOpen) {
        setDrawerOpen(false);
      }
      window.setTimeout(() => {
        setSentQuestion((current) => (current === question ? null : current));
      }, 1500);
    } catch (reason: unknown) {
      setNotice(`Gagal mengirim pertanyaan ke avatar: ${describeError(reason)}`);
    } finally {
      setSendingQuestion(null);
    }
  };

  const latestMessage = useMemo(
    () => (messages.length > 0 ? messages[messages.length - 1] : null),
    [messages],
  );

  const badge = CONNECTION_BADGE[phase];
  const isLive = phase === "live";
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
        className="avatar-panel lk-panel meshlite-livekit-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="meshlite-livekit-title"
      >
        {/* Unified Status Header (Desktop + Mobile — Locked Design from Branch 1/4) */}
        <header className="lk-header">
          <div className="lk-header-brand">
            <span className="avatar-mark lk-header-icon">
              <Sparkles size={17} aria-hidden="true" />
            </span>
            <div className="lk-header-copy">
              <p className="eyebrow">LiveKit 3/4 · feat/livekit-3-meshlite</p>
              <h2 id="meshlite-livekit-title">
                MeshLite<span className="lk-title-suffix"> · Easy Rent LiveKit</span>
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
              <span>{phase === "error" ? "Belum terhubung" : ACTIVITY_LABELS[activity]}</span>
            </span>
            <button
              className="icon-button lk-close-button"
              type="button"
              onClick={closeWidget}
              aria-label="Akhiri sesi MeshLite dan tutup"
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
            <h3>Kredensial MeshLite &amp; LiveKit Belum Lengkap</h3>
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
                  <h4>2. MeshLite Studio (Wajib)</h4>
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
                  onClick={() => void prepareSession()}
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
              {/* Primary Visual Stage: Dominant Left on Desktop, 63% Top Portrait on Mobile */}
              <div className="lk-stage-column">
                <div className="lk-video-stage meshlite-lk-frame">
                  <div className="meshlite-lk-media-host" ref={mediaHostRef} />

                  {!hasRemoteVideo ? (
                    <div className="avatar-video-placeholder">
                      <span className="avatar-placeholder-orbit">
                        {phase === "loading" || phase === "connecting" || isLive ? (
                          <LoaderCircle className="spin" size={24} aria-hidden="true" />
                        ) : (
                          <AudioLines size={24} aria-hidden="true" />
                        )}
                      </span>
                      <p>
                        {phase === "error"
                          ? "Sesi MeshLite belum aktif"
                          : isLive
                            ? "Menunggu video avatar MeshLite…"
                            : phase === "connecting"
                              ? "Menghubungkan ke MeshLite LiveKit"
                              : "MeshLite LiveKit Siap Terhubung"}
                      </p>
                      <span>
                        {phase === "ready"
                          ? "Klik Mulai di bawah untuk menyalakan video & suara avatar"
                          : "WebRTC real-time video · Deepgram + Luna + Edge TTS"}
                      </span>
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
                          : "Ketuk Mulai di bawah untuk mengaktifkan mikrofon & suara avatar MeshLite."}
                    </span>
                  </button>

                  {joinMs !== null || videoMs !== null ? (
                    <div className="lk-stage-telemetry" role="status">
                      {joinMs !== null ? <span>Join {joinMs}ms</span> : null}
                      {videoMs !== null ? <span>Avatar {videoMs}ms</span> : null}
                    </div>
                  ) : null}
                </div>

                {audioBlocked ? (
                  <div className="avatar-error lk-inline-error" role="alert">
                    <p>Browser memblokir autoplay audio avatar. Ketuk tombol berikut untuk memutar suara.</p>
                    <button type="button" onClick={() => void resumeBlockedAudio()}>
                      <Volume2 size={14} aria-hidden="true" /> Aktifkan Suara Avatar
                    </button>
                  </div>
                ) : null}

                {notice ? (
                  <p className="protoface-consent lk-inline-notice" role="status">
                    {notice}
                  </p>
                ) : null}

                {error ? (
                  <div className="avatar-error lk-inline-error" role="alert">
                    <p>{error}</p>
                    <button type="button" onClick={() => void prepareSession()}>
                      <RotateCcw size={14} aria-hidden="true" /> Muat ulang sesi
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Permanent Desktop Transcript Column (Hidden on Mobile; replaced by Bottom Sheet Drawer) */}
              <aside className="lk-desktop-transcript" aria-label="Live Transcript Desktop">
                <div className="conversation-heading">
                  <div>
                    <p className="eyebrow">LiveKit Multilingual · Deepgram + Luna + Edge TTS</p>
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

                <div
                  className="transcript-list lk-transcript-scroll"
                  aria-live="polite"
                  aria-relevant="additions text"
                >
                  {messages.length === 0 ? (
                    <div className="transcript-empty">
                      <span>
                        <AudioLines size={20} aria-hidden="true" />
                      </span>
                      <p>Percakapan MeshLite LiveKit muncul di sini</p>
                      <small>
                        {isLive
                          ? "Agent MeshLite bergabung & menyapa otomatis. Bicara dalam Bahasa Indonesia, Inggris, atau bahasa lain."
                          : "Klik Mulai di bar kontrol bawah untuk mengaktifkan video MeshLite, audio & mikrofon."}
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
                  <p>
                    {isLive
                      ? "3 Pertanyaan Uji Wajib (Klik untuk Kirim Langsung)"
                      : "3 Pertanyaan Uji Wajib (Video Record)"}
                  </p>
                  <div className="suggestion-list">
                    {MANDATORY_TEST_QUESTIONS.map((question, index) => (
                      <button
                        className="suggestion-chip"
                        type="button"
                        key={question}
                        disabled={sendingQuestion !== null}
                        onClick={() => void sendTemplatePrompt(question)}
                        title={
                          isLive
                            ? "Klik untuk kirim langsung ke avatar tanpa berbicara"
                            : "Salin pertanyaan (klik Mulai dulu untuk kirim langsung)"
                        }
                      >
                        <span>
                          {index + 1}. {question}
                        </span>
                        {sendingQuestion === question ? (
                          <LoaderCircle size={13} className="spin" aria-label="Mengirim" />
                        ) : sentQuestion === question ? (
                          <Check size={13} aria-label={isLive ? "Terkirim" : "Tersalin"} />
                        ) : isLive ? (
                          <SendHorizontal size={13} aria-label="Kirim ke avatar" />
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
                  ID / EN / Multibahasa · Deepgram + Luna + Edge TTS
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
                  {isLive ? (muted ? "Mic bisu" : "Level mic") : phase === "error" ? "Audio belum aktif" : "Audio siap"}
                </span>
                <div className="lk-mic-bars" aria-hidden="true">
                  {micBars.map((threshold, idx) => {
                    const active = isLive && !muted && effectiveMicLevel >= threshold * 0.4;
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
                  onClick={() => void toggleMute()}
                  aria-label={muted ? "Aktifkan mikrofon" : "Bisukan mikrofon"}
                >
                  {muted ? (
                    <MicOff size={18} aria-hidden="true" />
                  ) : (
                    <Mic size={18} aria-hidden="true" />
                  )}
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
                      <p className="eyebrow">Easy Rent Bali · MeshLite Multilingual</p>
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
                              <span>
                                {item.role === "assistant" ? "Asisten Easy Rent" : "Anda"}
                              </span>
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
                      <p>
                        {isLive
                          ? "Naskah Uji Wajib (ketuk untuk kirim langsung ke avatar)"
                          : "Naskah Uji Wajib (ketuk untuk salin)"}
                      </p>
                      <div className="suggestion-list">
                        {MANDATORY_TEST_QUESTIONS.map((question, index) => (
                          <button
                            className="suggestion-chip lk-mobile-chip"
                            type="button"
                            key={question}
                            disabled={sendingQuestion !== null}
                            onClick={() => void sendTemplatePrompt(question)}
                          >
                            <span>
                              {index + 1}. {question}
                            </span>
                            {sendingQuestion === question ? (
                              <LoaderCircle size={14} className="spin" aria-label="Mengirim" />
                            ) : sentQuestion === question ? (
                              <Check size={14} aria-label={isLive ? "Terkirim" : "Tersalin"} />
                            ) : isLive ? (
                              <SendHorizontal size={14} aria-label="Kirim ke avatar" />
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
          MeshLite LiveKit Plugin (3/4) <span>·</span> Deepgram <code>nova-3 (multi)</code> +{" "}
          <code>gpt-6-luna</code> + Edge TTS <code>id-ID-ArdiNeural</code> <span>·</span> Dual
          Design Desktop &amp; Mobile
        </footer>
      </section>
    </div>
  );
}
