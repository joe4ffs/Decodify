import { kindForChar, levelHeight, levelWidth } from '../data/legend';
import type { LevelDef, Phase } from '../types';

/** An axis-aligned rectangle in pixels: top-left corner plus size. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * True when two rectangles share interior area. Rectangles that only touch
 * along an edge (standing on a block, leaning on a wall) do **not** overlap.
 */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Shrink a rectangle on every side. Never returns a negative size. */
export function insetRect(rect: Rect, by: number): Rect {
  const w = Math.max(0, rect.w - by * 2);
  const h = Math.max(0, rect.h - by * 2);
  return { x: rect.x + (rect.w - w) / 2, y: rect.y + (rect.h - h) / 2, w, h };
}

/**
 * The collision rectangles of every block of one phase, merged into one
 * rectangle per horizontal run, exactly like the solid tiles.
 *
 * This is the single source of truth: `LevelManager` builds physics bodies
 * from it and `PhaseManager` uses it for the overlap rule, so the rule always
 * matches what the player actually collides with.
 */
export function phaseRects(level: LevelDef, phase: Phase, tileSize: number): Rect[] {
  const rects: Rect[] = [];
  const width = levelWidth(level);
  const height = levelHeight(level);

  for (let y = 0; y < height; y++) {
    let runStart = -1;
    for (let x = 0; x <= width; x++) {
      const char = level.map[y]?.[x] ?? '.';
      const matches = x < width && kindForChar(level, char) === phase;
      if (matches && runStart < 0) runStart = x;
      if (!matches && runStart >= 0) {
        rects.push({
          x: runStart * tileSize,
          y: y * tileSize,
          w: (x - runStart) * tileSize,
          h: tileSize,
        });
        runStart = -1;
      }
    }
  }

  return rects;
}
