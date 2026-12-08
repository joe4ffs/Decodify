/**
 * Hand-written Decoder content. This is what the player sees whenever the AI
 * is offline, slow, misconfigured or returns junk, and what they see *first*
 * even when it is online. The AI can only ever replace it with something
 * validated (see decoder.ts).
 */

/** What the Decoder is reacting to. */
export type Situation =
  | 'arrival'
  | 'firstFlip'
  | 'manyDeaths'
  | 'slow'
  | 'fast'
  | 'allShards';

/** The kind of trouble near where the player keeps dying or stalling. */
export type HazardKind = 'beam' | 'drone' | 'phase' | 'spikes' | 'none';

export const SITUATIONS: Situation[] = [
  'arrival',
  'firstFlip',
  'manyDeaths',
  'slow',
  'fast',
  'allShards',
];

export const HAZARD_KINDS: HazardKind[] = ['beam', 'drone', 'phase', 'spikes', 'none'];

export const FALLBACK_LINES: Record<Situation, string[]> = {
  arrival: [
    'Handshake accepted. You are the signal now.',
    'Cyan blocks exist in SIGNAL. Magenta blocks exist in NOISE.',
    'X or Shift flips the whole network. Use it.',
  ],
  firstFlip: [
    'You have not flipped yet. Press X or Shift.',
    'Blocked path? It is only solid in this phase.',
    'Flip, and the wall becomes a doorway.',
  ],
  manyDeaths: [
    'Packet loss is normal. Retransmitting you.',
    'Each relay you touch is a save point. Breathe.',
    'Watch one full cycle before you move.',
  ],
  slow: [
    'Latency is fine. Correct beats fast.',
    'Stuck? Look at the faint outlines: they are the other phase.',
    'Pause with Esc. Assist mode slows the firewalls.',
  ],
  fast: [
    'Low latency. The network barely saw you.',
    'Clean run so far. Do not get cocky at the beams.',
    'Fast signal. Try it again without dying.',
  ],
  allShards: [
    'Every shard decrypted. Thorough.',
    'Shards complete. Now find the exit.',
    'Data recovered. The uplink is waiting.',
  ],
};

/** Hints shown when the player is stuck near a kind of hazard. */
export const FALLBACK_HINTS: Record<HazardKind, string[]> = {
  beam: [
    'Firewalls flicker amber before they fire. Move on the flicker\'s end, not its start.',
    'Count one full firewall cycle from safety, then go right as it shuts off.',
  ],
  drone: [
    'A drone only exists in its own colour. Flip to the other phase and walk through it.',
    'Flip only once the drone behind you is clear: the flip wakes it up.',
  ],
  phase: [
    'Jump first, flip in the air. The block you need appears under your feet.',
    'If a flip is refused, a block would appear inside you. Step out and try again.',
  ],
  spikes: [
    'Short hops are safer than full jumps here. Tap jump instead of holding it.',
    'Line up on the edge of the platform before you jump the gap.',
  ],
  none: [
    'Try the other phase: the faint outlines show what will appear.',
    'Hold jump longer for height, tap it for a short hop.',
  ],
};

/** Deterministic pick so a hint does not flicker between two texts on retries. */
export function pick<T>(items: readonly T[], seed: number): T {
  return items[Math.abs(Math.floor(seed)) % items.length]!;
}

export function fallbackLines(situation: Situation): string[] {
  return [...FALLBACK_LINES[situation]];
}

export function fallbackHint(hazard: HazardKind, seed = 0): string {
  return pick(FALLBACK_HINTS[hazard], seed);
}
