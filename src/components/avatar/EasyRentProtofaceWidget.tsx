"use client";

import { AudioLines, LoaderCircle, Mic, MicOff, X } from "lucide-react";
import { ProtofaceAvatar, useProtofaceConversation } from "protoface-client/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Message = { id: string; role: "user" | "assistant"; text: string };

const prompts = ["Berapa harga sewa Avanza?", "Syarat sewa lepas kunci apa saja?", "Bisa antar ke Bandara Ngurah Rai?"];

export function EasyRentProtofaceWidget({ onClose }: { onClose: () => void }) {
  const [embedId, setEmbedId] = useState<string | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/avatar/session", { method: "POST", cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const payload: unknown = await response.json().catch(() => ({}));
        if (!response.ok) {
          const message = payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : "Protoface belum dapat disiapkan.";
          throw new Error(message);
        }
        if (!payload || typeof payload !== "object" || !("provider" in payload) || payload.provider !== "protoface" || !("session" in payload)) {
          throw new Error("Respons konfigurasi Protoface tidak valid.");
        }
        const session = payload.session;
        if (!session || typeof session !== "object" || !("embedId" in session) || typeof session.embedId !== "string" || !session.embedId) {
          throw new Error("Protoface Embed ID belum dikonfigurasi.");
        }
        setEmbedId(session.embedId);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setSetupError(reason instanceof Error ? reason.message : "Protoface belum dapat disiapkan.");
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="avatar-overlay" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}>
      <section className="avatar-panel protoface-panel" role="dialog" aria-modal="true" aria-labelledby="protoface-title">
        <header className="avatar-panel-header">
          <div className="avatar-title-wrap"><span className="avatar-mark"><AudioLines size={18} aria-hidden="true" /></span><div><p className="eyebrow">Benchmark kandidat 4/4 · Protoface</p><h2 id="protoface-title">Easy Rent · Avatar kartun</h2></div></div>
          <button className="icon-button avatar-close" type="button" onClick={onClose} aria-label="Akhiri sesi Protoface"><X size={19} aria-hidden="true" /></button>
        </header>
        {setupError ? <SetupError message={setupError} /> : embedId ? <ProtofaceConversation embedId={embedId} onClose={onClose} messages={messages} setMessages={setMessages} prompt={prompt} setPrompt={setPrompt} /> : <div className="protoface-loading"><LoaderCircle className="spin" size={24} aria-hidden="true" /><p>Menyiapkan percakapan Protoface</p></div>}
        <footer className="avatar-panel-footer">Protoface · percakapan dikelola oleh embed · sesi berakhir saat panel ditutup</footer>
      </section>
    </div>
  );
}

function ProtofaceConversation({
  embedId,
  onClose,
  messages,
  setMessages,
  prompt,
  setPrompt,
}: {
  embedId: string;
  onClose: () => void;
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  prompt: string | null;
  setPrompt: (value: string | null) => void;
}) {
  const conversation = useProtofaceConversation({ embedId });
  const controller = conversation.conversation;
  const [actionError, setActionError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const speakingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const offTranscript = controller.on("transcript", (event) => {
      const text = (event.text ?? event.content ?? "").trim();
      if (!text) return;
      const role: Message["role"] = event.role?.toLowerCase().includes("user") ? "user" : "assistant";
      setMessages((current) => [...current, { id: event.id ?? `${Date.now()}-${current.length}`, role, text }].slice(-30));
      if (role === "assistant") {
        setSpeaking(true);
        if (speakingTimerRef.current !== null) window.clearTimeout(speakingTimerRef.current);
        speakingTimerRef.current = window.setTimeout(() => setSpeaking(false), 1800);
      }
    });
    const offError = controller.on("error", ({ error }) => setActionError(error.message));
    const onPageHide = () => { void controller.end(); };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      offTranscript();
      offError();
      if (speakingTimerRef.current !== null) window.clearTimeout(speakingTimerRef.current);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [controller, onClose, setMessages]);

  const startAction = useCallback(async () => {
    setActionError(null);
    try {
      if (conversation.status === "device_access_required") await conversation.requestPermissions();
      else if (conversation.status === "consent_required") await conversation.acceptConsent();
      else if (conversation.status === "ready_to_begin") await conversation.start();
      else if (conversation.status === "failed" || conversation.status === "ended") await conversation.restart();
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "Percakapan Protoface gagal dimulai.");
    }
  }, [conversation]);

  const toggleMic = useCallback(() => {
    void conversation.setMicrophoneEnabled(!controller.state.microphoneEnabled).catch((reason: unknown) => {
      setActionError(reason instanceof Error ? reason.message : "Status mikrofon tidak dapat diubah.");
    });
  }, [controller, conversation]);

  const statusText = useMemo(() => {
    if (conversation.status === "joining" || conversation.status === "waiting_for_avatar") return "Connecting";
    if (conversation.status === "failed") return "Error";
    if (conversation.status === "live") return speaking ? "Speaking" : "Listening";
    return "Idle";
  }, [conversation.status, speaking]);

  const buttonText = conversation.status === "device_access_required"
    ? "Izinkan mikrofon"
    : conversation.status === "consent_required"
      ? "Setuju dan lanjut"
      : conversation.status === "ready_to_begin"
        ? "Mulai percakapan"
        : conversation.status === "failed" || conversation.status === "ended"
          ? "Coba lagi"
          : conversation.status === "loading"
            ? "Memuat percakapan..."
            : "Menghubungkan...";

  const canStart = conversation.status === "device_access_required" || conversation.status === "consent_required" || conversation.status === "ready_to_begin" || conversation.status === "failed" || conversation.status === "ended";
  const microphoneEnabled = controller.state.microphoneEnabled;

  return (
    <div className="avatar-workspace protoface-workspace">
      <div className="avatar-visual-column">
        <div className="avatar-video-frame protoface-frame">
          <ProtofaceAvatar conversation={controller} className="protoface-avatar-media" />
          {conversation.status !== "live" ? <div className="avatar-video-placeholder"><span className="avatar-placeholder-orbit">{conversation.status === "joining" || conversation.status === "waiting_for_avatar" ? <LoaderCircle className="spin" size={24} aria-hidden="true" /> : <AudioLines size={24} aria-hidden="true" />}</span><p>{conversation.status === "failed" ? "Sesi belum tersedia" : conversation.status === "loading" ? "Memuat konfigurasi" : "Siap memulai percakapan"}</p><span>Protoface · avatar live</span></div> : null}
          <div className={`avatar-status ${conversation.status === "failed" ? "status-error" : conversation.status === "live" ? speaking ? "status-speaking" : "status-listening" : "status-connecting"}`}><span className="status-indicator" />{statusText}</div>
        </div>
        <div className="avatar-controls">
          <button className={`control-button ${!microphoneEnabled ? "control-muted" : ""}`} type="button" onClick={toggleMic} disabled={conversation.status !== "live"} aria-label={microphoneEnabled ? "Bisukan mikrofon" : "Aktifkan mikrofon"}>{microphoneEnabled ? <Mic size={16} aria-hidden="true" /> : <MicOff size={16} aria-hidden="true" />}{microphoneEnabled ? "Mute mic" : "Unmute mic"}</button>
          <button className="control-button control-end" type="button" onClick={onClose}><X size={15} aria-hidden="true" />Akhiri sesi</button>
          {canStart ? <button className="protoface-start-button" type="button" onClick={() => void startAction()}>{buttonText}</button> : null}
        </div>
        {conversation.status === "consent_required" && conversation.consent?.text ? <p className="protoface-consent">{conversation.consent.text}</p> : null}
        {conversation.error || actionError ? <div className="avatar-error" role="alert"><p>{actionError ?? conversation.error?.message}</p></div> : null}
      </div>
      <div className="avatar-conversation-column">
        <div className="conversation-heading"><div><p className="eyebrow">Protoface · Live</p><h3>Live Transcript</h3></div></div>
        <div className="transcript-list" aria-live="polite">
          {messages.length ? messages.map((message) => <div className="luna-message" key={message.id}><strong>{message.role === "user" ? "Anda" : "Avatar"}</strong><p>{message.text}</p></div>) : <div className="transcript-empty"><span><AudioLines size={20} aria-hidden="true" /></span><p>Menunggu percakapan</p><small>Transcript muncul setelah percakapan Protoface dimulai.</small></div>}
        </div>
        <div className="suggestion-area"><p>Panduan pertanyaan Easy Rent · ucapkan ke avatar</p><div className="suggestion-list">{prompts.map((item) => <button className="suggestion-chip" type="button" key={item} onClick={() => setPrompt(item)}><span>{item}</span></button>)}</div></div>
        {prompt ? <p className="beyondpresence-prompt" role="status">Ucapkan: “{prompt}” <button type="button" onClick={() => setPrompt(null)}>Tutup</button></p> : null}
      </div>
    </div>
  );
}

function SetupError({ message }: { message: string }) {
  return <div className="protoface-setup-error" role="alert"><AudioLines size={21} aria-hidden="true" /><div><h3>Protoface belum siap</h3><p>{message}</p><small>API key dan avatar ID saja belum cukup untuk percakapan terkelola. Tambahkan PROTOFACE_EMBED_ID di .env.local.</small></div></div>;
}
