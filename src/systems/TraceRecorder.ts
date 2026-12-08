/** Phaser-free movement history for the Echo replay. */

export interface TracePoint {
  t: number;
  x: number;
  y: number;
  feet: number;
  flip: boolean;
}

export const TRACE_WINDOW_MS = 2500;
export const TRACE_READY_MS = 500;

export class TraceRecorder {
  points: TracePoint[] = [];

  constructor(readonly windowMs = TRACE_WINDOW_MS) {}

  record(point: TracePoint): void {
    this.points.push({ ...point });
    const cutoff = point.t - this.windowMs;
    while (this.points.length > 0 && this.points[0].t < cutoff) this.points.shift();
  }

  get ready(): boolean {
    if (this.points.length < 2) return false;
    return this.points[this.points.length - 1].t - this.points[0].t >= TRACE_READY_MS;
  }

  snapshot(): TracePoint[] {
    return this.points.map((point) => ({ ...point }));
  }

  clear(): void {
    this.points = [];
  }
}

/** Position `elapsedMs` after the first point, linearly interpolated and clamped to the ends. */
export function sampleTrace(points: TracePoint[], elapsedMs: number): TracePoint {
  const first = points[0];
  const last = points[points.length - 1];
  const t = first.t + elapsedMs;
  if (t <= first.t) return { ...first };
  if (t >= last.t) return { ...last };
  let i = 1;
  while (points[i].t < t) i++;
  const a = points[i - 1];
  const b = points[i];
  const k = (t - a.t) / (b.t - a.t || 1);
  return {
    t,
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    feet: a.feet + (b.feet - a.feet) * k,
    flip: k < 0.5 ? a.flip : b.flip,
  };
}
