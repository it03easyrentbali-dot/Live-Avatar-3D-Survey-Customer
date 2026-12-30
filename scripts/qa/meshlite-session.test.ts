import { afterEach, expect, test } from "bun:test";
import { POST } from "../../src/app/api/livekit/token/route";
import { describeMeshLiteMediaFailure, loadMeshLite, sessionTokenFromAgent } from "../../src/lib/livekit/meshlite-client";
import type { Room } from "livekit-client";

const names = ["ACTIVE_LIVEKIT_PROVIDER", "LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET", "MESHLITE_API_KEY", "MESHLITE_AVATAR_ID", "MESHLITE_PUBLISHABLE_KEY", "MESHLITE_PUBLIC_ORIGIN", "DEEPGRAM_API_KEY", "LLM_BASE_URL", "LLM_API_KEY", "LLM_MODEL"];
const previous = Object.fromEntries(names.map((k) => [k, process.env[k]]));
afterEach(() => { for (const key of names) { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key]; } });
function configured() {
  Object.assign(process.env, {
    ACTIVE_LIVEKIT_PROVIDER: "meshlite", LIVEKIT_URL: "wss://local-test.invalid", LIVEKIT_API_KEY: "unit-api", LIVEKIT_API_SECRET: "unit-private-signing-secret-long-enough",
    MESHLITE_API_KEY: "unit-provider-private", MESHLITE_AVATAR_ID: "unit-avatar", MESHLITE_PUBLISHABLE_KEY: "unit-public", MESHLITE_PUBLIC_ORIGIN: "http://localhost:3000",
    DEEPGRAM_API_KEY: "unit-stt", LLM_BASE_URL: "https://unit.invalid", LLM_API_KEY: "unit-llm-private", LLM_MODEL: "gpt-6-luna",
  });
}

test("rejects cross-origin token requests before issuing a session", async () => {
  configured();
  const r = await POST(new Request("http://localhost:3000/api/livekit/token", { method: "POST", headers: { origin: "http://different.invalid" } }));
  expect(r.status).toBe(403);
});
test("locks other candidates out of this branch", async () => {
  configured(); process.env.ACTIVE_LIVEKIT_PROVIDER = "simli";
  const r = await POST(new Request("http://localhost:3000/api/livekit/token", { method: "POST" }));
  expect(r.status).toBe(409);
});
test("issues only public MeshLite configuration and ephemeral LiveKit authorization", async () => {
  configured();
  const r = await POST(new Request("http://localhost:3000/api/livekit/token", { method: "POST" }));
  const d = await r.json();
  expect(r.status).toBe(200);
  expect(d.provider).toBe("meshlite");
  expect(d.session.agentName).toBe("easyrent-meshlite");
  expect(typeof d.session.roomToken === "string").toBe(true);
  expect(["unit-provider-private", "unit-private-signing-secret", "unit-llm-private"].some(k => JSON.stringify(d).includes(k))).toBe(false);
});
test("sanitizes the provider's rejected-key RPC result", async () => {
  const room = { remoteParticipants: new Map([["worker", { identity: "worker", isAgent: true }]]), localParticipant: { performRpc: async () => { throw { code: 2001, data: JSON.stringify({ code: "KEY_INVALID", sensitive: "private-details" }) }; } } } as unknown as Room;
  let message = "";
  try { await sessionTokenFromAgent(room, new AbortController().signal); } catch (e) { message = (e as Error).message; }
  expect(message.includes("KEY_INVALID")).toBe(true);
  expect(message.includes("private-details")).toBe(false);
  expect(message.includes("Perbarui secret")).toBe(false);
});
test("does not request provider credentials after cancellation", async () => {
  const signal = new AbortController(); signal.abort(); let requested = false;
  const room = { remoteParticipants: new Map(), localParticipant: { performRpc: async () => { requested = true; } } } as unknown as Room;
  try { await sessionTokenFromAgent(room, signal.signal); } catch { /* expected abort */ }
  expect(requested).toBe(false);
});
test("distinguishes observed render timeout without echoing upstream details", () => {
  const message = describeMeshLiteMediaFailure({code:"AVATAR_TIMEOUT", token:"do-not-echo", message:"private-upstream"});
  expect(message).toContain("AVATAR_TIMEOUT");
  expect(message).not.toContain("KEY_INVALID");
  expect(message).not.toContain("do-not-echo");
  expect(message).not.toContain("private-upstream");
  expect(describeMeshLiteMediaFailure({code:"private-upstream"})).not.toContain("private-upstream");
});
test("replaces stale player with the official Console187 script before mounting", async () => {
  const savedWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const savedDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const script = {src:"", async:false, crossOrigin:"", remove() {}, onload:undefined as (()=>void)|undefined};
  const browser = {MeshLite:{version:"1.11.85"}, setTimeout, clearTimeout};
  Object.defineProperty(globalThis,"window",{configurable:true,value:browser});
  Object.defineProperty(globalThis,"document",{configurable:true,value:{
    createElement:()=>script,
    head:{appendChild:()=>queueMicrotask(()=>{browser.MeshLite={version:"1.11.87"};script.onload?.();})},
  }});
  try {
    const sdk = await loadMeshLite();
    expect(script.src).toBe("https://console.meshlite.io/sdk/1.11.87/meshlite.js");
    expect(script.crossOrigin).toBe("anonymous");
    expect(sdk.version).toBe("1.11.87");
  } finally {
    if(savedWindow)Object.defineProperty(globalThis,"window",savedWindow);else Reflect.deleteProperty(globalThis,"window");
    if(savedDocument)Object.defineProperty(globalThis,"document",savedDocument);else Reflect.deleteProperty(globalThis,"document");
  }
});
