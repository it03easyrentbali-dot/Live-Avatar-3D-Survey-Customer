import type { SimliClient } from "simli-client";

type SimliClientInternals = {
  connection?: {
    signalingConnection?: {
      wsConnection?: WebSocket;
      sendAudioData?: (data: Uint8Array) => void;
    };
  };
};

export function guardSimliAudioSocket(client: SimliClient): void {
  // simli-client 3.2 sends worklet chunks through this private sender without checking socket state.
  const signaling = (client as unknown as SimliClientInternals).connection?.signalingConnection;
  const sendAudioData = signaling?.sendAudioData;
  const socket = signaling?.wsConnection;
  if (!signaling || !sendAudioData || !socket) return;

  signaling.sendAudioData = (data) => {
    if (socket.readyState !== WebSocket.OPEN) return;
    sendAudioData.call(signaling, data);
  };
}
