import { kindForChar } from '../data/legend';
import type { LevelDef } from '../types';
import type { HazardKind } from './fallbacks';

/**
 * The most relevant hazard within `radius` tiles of a tile position.
 * Used to make stall hints specific. Priority follows how often each one is
 * the real cause: beams, then drones, then spikes, then phase gaps.
 */
export function hazardNear(level: LevelDef, tileX: number, tileY: number, radius = 6): HazardKind {
  const near = (x: number, y: number) =>
    Math.abs(x - tileX) <= radius && Math.abs(y - tileY) <= radius;
  const objects = level.objects ?? [];

  if (objects.some((o) => o.type === 'hazard.firewall' && near(o.x, o.y))) return 'beam';

  const droneNear = objects.some((o) => {
    if (o.type !== 'enemy.drone') return false;
    const dx = typeof o.dx === 'number' ? o.dx : 0;
    const dy = typeof o.dy === 'number' ? o.dy : 0;
    // Anywhere along its patrol counts.
    return near(o.x, o.y) || near(o.x + dx, o.y + dy) || near(o.x + dx / 2, o.y + dy / 2);
  });
  if (droneNear) return 'drone';

  let spikes = false;
  let phase = false;
  for (let y = Math.max(0, tileY - radius); y <= tileY + radius; y++) {
    const row = level.map[y];
    if (!row) continue;
    for (let x = Math.max(0, tileX - radius); x <= tileX + radius; x++) {
      const kind = kindForChar(level, row[x] ?? '.');
      if (kind === 'spike') spikes = true;
      if (kind === 'signal' || kind === 'noise') phase = true;
    }
  }
  if (spikes) return 'spikes';
  if (phase) return 'phase';
  return 'none';
}

/** A rough target time for a level, ms: about 0.4 s per tile of width. */
export function parTimeFor(level: LevelDef): number {
  return (level.map[0]?.length ?? 40) * 400;
}
