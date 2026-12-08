import { bus } from '@/core/EventBus';

export type AiStatus = 'unknown' | 'online' | 'offline' | 'disabled';

/**
 * Whether the AI gateway answered the last request with something usable.
 * `unknown` until the first request finishes. Purely informational: nothing
 * in the game waits on it.
 */
class AiStatusTracker {
  private value: AiStatus = 'unknown';

  get status(): AiStatus {
    return this.value;
  }

  report(ok: boolean): void {
    const next: AiStatus = ok ? 'online' : 'offline';
    if (next === this.value) return;
    this.value = next;
    bus.emit('ai:status', { status: next });
  }

  /** No AI is configured: no request will ever be sent. */
  disable(): void {
    if (this.value === 'disabled') return;
    this.value = 'disabled';
    bus.emit('ai:status', { status: 'disabled' });
  }

  /** Tests only. */
  reset(): void {
    this.value = 'unknown';
  }
}

export const aiStatus = new AiStatusTracker();

export function aiStatusLabel(status: AiStatus): string {
  switch (status) {
    case 'online':
      return 'AI DECODER: ONLINE';
    case 'offline':
      return 'AI DECODER: OFFLINE (built-in lines)';
    case 'disabled':
      return 'AI DECODER: not configured (built-in lines)';
    default:
      return 'AI DECODER: connecting… (built-in lines)';
  }
}
