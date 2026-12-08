/**
 * Rewrite keyboard instructions for touch players, who see on-screen buttons
 * (◀ ▶ move, ⤒ jump, ⇄ flip) instead of a keyboard. Pure, so it is testable.
 */
const RULES: Array<[RegExp, string]> = [
  [/A \/ D or the arrow keys/g, 'the ◀ ▶ buttons'],
  [/\bX or Shift\b/g, 'the ⇄ button'],
  [/\bwith Space\b/g, 'with ⤒'],
];

export function touchText(text: string): string {
  return RULES.reduce((out, [pattern, replacement]) => out.replace(pattern, replacement), text);
}

/** True on phones and tablets, where the on-screen controls are shown. */
export function isTouchDevice(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
}
