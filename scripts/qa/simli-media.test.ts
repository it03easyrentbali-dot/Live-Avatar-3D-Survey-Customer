import { expect, test } from "bun:test";
import { isSimliAvatarPublisher } from "../../src/lib/livekit/simli-media";

test("only the synchronized Simli publisher may replace the playback track", () => {
  const publications = [
    { publisher: "simli-avatar-agent", track: "synchronized-avatar" },
    { publisher: "guest-other", track: "unrelated-microphone" },
    { publisher: "agent-worker", track: "unsynchronized-tts" },
  ];
  const selected = publications.filter((p) => isSimliAvatarPublisher(p.publisher)).at(-1);
  expect(selected?.track).toBe("synchronized-avatar");
});
