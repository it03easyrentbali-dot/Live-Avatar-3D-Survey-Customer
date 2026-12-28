/** Identity used by the official Python Simli AvatarSession on this branch. */
export const SIMLI_AVATAR_PUBLISHER = "simli-avatar-agent";

export function isSimliAvatarPublisher(identity: string): boolean {
  return identity === SIMLI_AVATAR_PUBLISHER;
}
