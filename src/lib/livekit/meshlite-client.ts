import type { Room } from "livekit-client";

// Official /api/v1/sdk/stable release checked 2 Jan 2027; types fetched before use.
export const MESHLITE_SDK_VERSION = "1.11.88";
export const MESHLITE_SERVER = "https://console.meshlite.io";

export function describeMeshLiteMediaFailure(detail: Record<string, unknown>): string {
  if (detail.code === "KEY_INVALID") {
    return "MeshLite menolak pembuatan sesi (KEY_INVALID / HTTP 401). LiveKit dapat terhubung, tetapi pasangan secret/publishable belum diterima oleh MeshLite. Minta pemeriksaan pengenalan key pada project/environment yang sama; jangan membuat key baru berulang.";
  }
  if (detail.code === "ORIGIN_NOT_ALLOWED" || detail.code === "ENVIRONMENT_MISMATCH") {
    return "MeshLite menolak origin atau environment sesi. Cocokkan origin localhost dan pasangan key Test pada project yang sama di Console.";
  }
  if (detail.code === "AVATAR_NOT_ALLOWED") {
    return "MeshLite menolak akses avatar (AVATAR_NOT_ALLOWED). Periksa avatar yang diizinkan untuk project dan paket pada Console.";
  }
  if (detail.code === "QUOTA" || detail.code === "PLAN_REQUIRED") {
    return "MeshLite melaporkan batas kuota atau akses paket. Periksa entitlement pada Console; status ini berasal dari respons provider, bukan perkiraan dari timeout.";
  }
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
    sessionToken: (request?: { reason: "initial" | "reconnect" | "expired" }) => Promise<string>;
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

export function armMeshLiteStartupDeadline(
  signal: AbortSignal, onTimeout: () => void, timeoutMs = 60_000,
): () => void {
  if (signal.aborted) return () => undefined;
  let settled = false;
  const cancel = () => {
    settled = true;
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  };
  const timer = setTimeout(() => {
    if (settled || signal.aborted) return;
    cancel();
    onTimeout();
  }, timeoutMs);
  signal.addEventListener("abort", cancel, { once: true });
  return cancel;
}

export function createMeshLiteTokenSource(
  room: Room, signal: AbortSignal, onFailure: (message: string) => void,
) {
  let initial: Promise<string> | undefined;
  const getInitial = () => initial ??= sessionTokenFromAgent(room, signal, onFailure);
  return {
    initial: getInitial,
    // Share the initial handoff with preflight; never reuse a consumed token on
    // a later reconnect/expiry. Tokens stay only in this session's closure.
    forAvatar: (request?: { reason: "initial" | "reconnect" | "expired" }) =>
      !request || request.reason === "initial"
        ? getInitial()
        : sessionTokenFromAgent(room, signal, onFailure),
  };
}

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

export async function sessionTokenFromAgent(
  room: Room,
  signal: AbortSignal,
  onFailure?: (message: string) => void,
): Promise<string> {
  try {
    return await requestSessionToken(room, signal);
  } catch (reason) {
    // The SDK normalizes rejected callbacks to a generic PROVIDER event. Surface
    // our sanitized RPC result first; a cancelled/old session must never update UI.
    if (!signal.aborted && reason instanceof Error) onFailure?.(reason.message);
    throw reason;
  }
}

async function requestSessionToken(room: Room, signal: AbortSignal): Promise<string> {
  const deadline = performance.now() + 45000;
  while (!signal.aborted && performance.now() < deadline) {
    const agent = [...room.remoteParticipants.values()].find((p) => p.isAgent);
    if (agent) {
      try {
        const reply = await room.localParticipant.performRpc({
          destinationIdentity: agent.identity,
          method: "meshlite.session_token",
          payload: "{}",
          // livekit-client 2.26.3 uses milliseconds, not Python's seconds.
          responseTimeout: 20_000,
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
          if ([1501, 1502, 1503, 1506].includes(Number(code))) {
            throw new Error("Permintaan sesi avatar melalui LiveKit tidak selesai (RPC timeout atau koneksi ditutup). Ini belum membuktikan key salah atau kuota habis. Periksa status worker dan jaringan, lalu mulai ulang sesi.");
          }
          throw new Error(describeMeshLiteMediaFailure({ code: providerCode }));
        }
      }
    }
    await new Promise((resolve) => window.setTimeout(resolve, 500));
  }
  throw new Error("Sesi MeshLite dihentikan atau agent belum siap dalam batas waktu.");
}
