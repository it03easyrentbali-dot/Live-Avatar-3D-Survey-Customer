import type { Room } from "livekit-client";

// Official /api/v1/sdk/stable release checked 2 Jan 2027; types fetched before use.
export const MESHLITE_SDK_VERSION = "1.11.88";
export const MESHLITE_SERVER = "https://console.meshlite.io";

export function describeMeshLiteMediaFailure(detail: Record<string, unknown>): string {
  if (detail.code === "AVATAR_TIMEOUT") {
    return "MeshLite belum menyiapkan wajah dalam batas waktu (AVATAR_TIMEOUT). Jika dokumen iframe ditolak HTTP 403, periksa akses embed pada Console. Token sesi berhasil belum berarti render wajah siap.";
  }
  if (detail.code === "SDK_UPGRADE_REQUIRED") {
    return `MeshLite meminta player terbaru (SDK_UPGRADE_REQUIRED). Versi konfigurasi saat ini ${MESHLITE_SDK_VERSION}; muat ulang halaman.`;
  }
  return "MeshLite belum berhasil menampilkan avatar. Periksa izin embed, origin dan kuota pada Console.";
}
export type MeshLiteLink = {
  on: (event: string, callback: (detail: Record<string, unknown>) => void) => unknown;
  resumeAudio: () => Promise<void>;
  detach: (reason?: string) => void;
};
export type MeshLiteAvatar = {
  attachLiveKit: (room: Room, options?: { fallback?: boolean; output?: "auto" | "page" | "frame" }) => MeshLiteLink;
  on: (event: string, callback: (message?: unknown, detail?: unknown) => void) => unknown;
  unmount: () => void;
};
type MeshLiteSDK = {
  version: string;
  mount: (options: {
    container: HTMLElement;
    server: string;
    avatar: string;
    publishableKey: string;
    sessionToken: () => Promise<string>;
    audio: "livekit";
    locale: "en";
    captions: "off";
    controls: "external";
    languageControl: "external";
    appearance: "seamless";
    background: "opaque";
    newSession: boolean;
  }) => MeshLiteAvatar;
};
declare global { interface Window { MeshLite?: MeshLiteSDK } }

let loading: Promise<MeshLiteSDK> | undefined;
export function loadMeshLite(): Promise<MeshLiteSDK> {
  if (window.MeshLite?.version === MESHLITE_SDK_VERSION) return Promise.resolve(window.MeshLite);
  if (loading) return loading;
  loading = new Promise<MeshLiteSDK>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${MESHLITE_SERVER}/sdk/${MESHLITE_SDK_VERSION}/meshlite.js`;
    script.async = true;
    script.crossOrigin = "anonymous";
    const fail = () => {
      window.clearTimeout(timer);
      script.remove();
      loading = undefined;
      reject(new Error("SDK MeshLite belum dapat dimuat. Periksa jaringan lalu coba lagi."));
    };
    const timer = window.setTimeout(fail, 20000);
    script.onerror = fail;
    script.onload = () => {
      window.clearTimeout(timer);
      if (window.MeshLite?.version !== MESHLITE_SDK_VERSION) return fail();
      resolve(window.MeshLite);
    };
    document.head.appendChild(script);
  });
  return loading;
}

export async function sessionTokenFromAgent(room: Room, signal: AbortSignal): Promise<string> {
  const deadline = performance.now() + 45000;
  while (!signal.aborted && performance.now() < deadline) {
    const agent = [...room.remoteParticipants.values()].find((p) => p.isAgent);
    if (agent) {
      try {
        const reply = await room.localParticipant.performRpc({
          destinationIdentity: agent.identity,
          method: "meshlite.session_token",
          payload: "{}",
          responseTimeout: 20,
        });
        if (signal.aborted) throw new DOMException("Session ended", "AbortError");
        const result: unknown = JSON.parse(reply);
        if (result && typeof result === "object" && "sessionToken" in result && typeof result.sessionToken === "string") return result.sessionToken;
        throw new Error("Invalid session payload");
      } catch (reason) {
        if (signal.aborted) throw new DOMException("Session ended", "AbortError");
        const code = reason && typeof reason === "object" && "code" in reason ? reason.code : undefined;
        if (![1400, 1401, 2002].includes(Number(code))) {
          let providerCode: unknown;
          if (reason && typeof reason === "object" && "data" in reason && typeof reason.data === "string") {
            try { providerCode = JSON.parse(reason.data).code; } catch { /* safe generic error below */ }
          }
          if (providerCode === "KEY_INVALID") {
            throw new Error("MeshLite menolak autentikasi sesi (KEY_INVALID). Periksa pengenalan key dan pasangan Test pada Console; jangan revoke atau membuat secret baru berulang.");
          }
          throw new Error("MeshLite menolak sesi avatar. Periksa key, izin embed, avatar dan origin pada Console.");
        }
      }
    }
    await new Promise((resolve) => window.setTimeout(resolve, 500));
  }
  throw new Error("Sesi MeshLite dihentikan atau agent belum siap dalam batas waktu.");
}
