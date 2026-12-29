/** Verified official Python plugin1.9.7 Cloud publisher identity. */
export const BITHUMAN_AVATAR_PUBLISHER = "bithuman-avatar-agent";
export function isBitHumanAvatarPublisher(identity: string): boolean {
  return identity === BITHUMAN_AVATAR_PUBLISHER;
}
