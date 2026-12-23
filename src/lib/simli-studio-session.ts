// Mirrors Simli Studio's published /auto/webrtc/p2p protocol (December 2026).
// This compatibility adapter is isolated because Simli Auto is deprecated.
type StudioOptions = {
  sessionToken: string;
  agentId: string;
  video: HTMLVideoElement;
  audio: HTMLAudioElement;
  onStatus: (status: "connecting" | "listening" | "speaking" | "error") => void;
  onCaption: (text: string) => void;
  onUserCaption: (text: string) => void;
  onError: (message: string) => void;
  onAudioBlocked: () => void;
};

export function connectSimliStudio(options: StudioOptions) {
  let stopped = false;
  let peer: RTCPeerConnection | null = null;
  let microphone: MediaStream | null = null;
  let micEnabled = true;
  let microphoneAdded = false;
  let outputText = "";
  const candidates: Array<RTCIceCandidateInit | null> = [];
  let operation = Promise.resolve();
  const socket = new WebSocket("wss://api.simli.ai/auto/webrtc/p2p?model=trinity2");
  const send = (message: object) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };
  const timeout = window.setTimeout(() => fail("Koneksi suara Simli melewati batas waktu. Coba mulai sesi baru."), 60_000);
  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(timeout);
    send({ type: "stop" });
    socket.close();
    peer?.close();
    peer = null;
    microphone?.getTracks().forEach((track) => track.stop());
    microphone = null;
    options.video.srcObject = null;
    options.audio.pause();
    options.audio.srcObject = null;
  };
  const fail = (message: string) => {
    if (stopped) return;
    options.onStatus("error");
    options.onError(message);
    stop();
  };
  // Speech goes to the managed agent over its send-only mic transceiver,
  // never to SimliClient.listenToMediastreamTrack (which would echo the user).
  const micRequest = Promise.resolve().then(() => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }));
  void micRequest.then((stream) => {
    if (stopped) stream.getTracks().forEach((track) => track.stop());
    else microphone = stream;
  }).catch(() => fail("Izin mikrofon ditolak atau perangkat tidak tersedia. Izinkan mikrofon lalu mulai sesi baru."));
  const attachMicrophone = async (connection: RTCPeerConnection) => {
    if (microphoneAdded || stopped) return;
    microphoneAdded = true;
    const stream = await micRequest;
    if (stopped || peer !== connection) return;
    const track = stream.getAudioTracks()[0];
    if (!track) throw new Error("Microphone unavailable");
    track.enabled = micEnabled;
    connection.addTransceiver(track, { direction: "sendonly" });
    await connection.setLocalDescription(await connection.createOffer());
    if (!stopped) send({ type: "mic-offer", sdp: connection.localDescription?.sdp });
  };
  const takeCandidate = async (candidate: RTCIceCandidateInit | null) => {
    if (!peer) return;
    if (!peer.remoteDescription) candidates.push(candidate);
    else await peer.addIceCandidate(candidate ?? { candidate: "" });
  };
  const onMessage = async (data: string) => {
    if (stopped) return;
    const message = JSON.parse(data) as Record<string, unknown>;
    switch (message.type) {
      case "session": {
        if (peer) return;
        const connection = new RTCPeerConnection({ iceServers: Array.isArray(message.iceServers) ? message.iceServers as RTCIceServer[] : [] });
        peer = connection;
        connection.addTransceiver("audio", { direction: "recvonly" });
        connection.addTransceiver("video", { direction: "recvonly" });
        let offered = false;
        const localCandidates: Array<RTCIceCandidateInit | null> = [];
        connection.onicecandidate = (event) => {
          const candidate = event.candidate?.toJSON() ?? null;
          if (offered) send({ type: "candidate", candidate });
          else localCandidates.push(candidate);
        };
        connection.ontrack = (event) => {
          if (stopped) return;
          const stream = new MediaStream([event.track]);
          if (event.track.kind === "video") {
            options.video.muted = true;
            options.video.srcObject = stream;
            void options.video.play().catch(() => undefined);
            options.video.requestVideoFrameCallback(() => {
              if (!stopped) { clearTimeout(timeout); options.onStatus("listening"); }
            });
          } else {
            options.audio.srcObject = stream;
            options.audio.muted = false;
            options.audio.volume = 1;
            void options.audio.play().catch(() => { if (!stopped) options.onAudioBlocked(); });
          }
        };
        connection.onconnectionstatechange = () => {
          if (stopped) return;
          if (connection.connectionState === "connected") {
            send({ type: "connected" });
            void attachMicrophone(connection).catch(() => fail("Mikrofon belum dapat terhubung ke agent Simli."));
          } else if (connection.connectionState === "failed") fail("Koneksi WebRTC Simli terputus. Mulai sesi baru.");
        };
        await connection.setLocalDescription(await connection.createOffer());
        if (stopped) return;
        send({ type: "offer", sdp: connection.localDescription?.sdp });
        offered = true;
        for (const candidate of localCandidates) send({ type: "candidate", candidate });
        break;
      }
      case "answer":
      case "mic-answer":
        if (peer && typeof message.sdp === "string") {
          await peer.setRemoteDescription({ type: "answer", sdp: message.sdp });
          for (const candidate of candidates.splice(0)) await takeCandidate(candidate);
        }
        break;
      case "candidate": await takeCandidate(message.candidate as RTCIceCandidateInit | null); break;
      case "response.created": outputText = ""; options.onStatus("speaking"); break;
      case "response.output_audio_transcript.delta":
        if (typeof message.delta === "string") { outputText += message.delta; options.onCaption(outputText); }
        break;
      case "conversation.item.input_audio_transcription.completed":
        if (typeof message.transcript === "string") options.onUserCaption(message.transcript);
        break;
      case "response.done": options.onStatus("listening"); break;
      case "error": fail(`Simli menolak sesi suara (HTTP ${typeof message.status === "number" ? message.status : "error"}). Periksa konfigurasi Studio dan kredit.`); break;
      case "ended": fail("Sesi suara Simli berakhir. Mulai sesi baru untuk melanjutkan."); break;
    }
  };
  socket.onopen = () => send({ agentId: options.agentId, sessionToken: options.sessionToken });
  socket.onmessage = (event) => {
    operation = operation.then(() => onMessage(String(event.data))).catch(() => fail("Pesan sesi Simli tidak dapat diproses. Mulai sesi baru."));
  };
  socket.onerror = () => fail("WebSocket Simli tidak dapat terhubung. Periksa jaringan lalu mulai sesi baru.");
  socket.onclose = () => { if (!stopped) fail("Koneksi suara Simli ditutup. Mulai sesi baru."); };
  return {
    stop,
    setMicEnabled(enabled: boolean) {
      micEnabled = enabled;
      microphone?.getAudioTracks().forEach((track) => { track.enabled = enabled; });
    },
  };
}
