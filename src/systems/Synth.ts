/** Small original Web Audio cues; no downloaded assets or network dependency. */
class Synth {
  private context?: AudioContext;
  muted = false;
  constructor() {
    try {
      this.muted = localStorage.getItem('decodify.muted') === 'true';
    } catch {}
  }
  toggle(): void {
    this.muted = !this.muted;
    try {
      localStorage.setItem('decodify.muted', String(this.muted));
    } catch {}
  }
  play(notes: number[]): void {
    if (this.muted) return;
    try {
      this.context ??= new AudioContext();
      const ctx = this.context;
      void ctx.resume().catch(() => {});
      notes.forEach((hz, i) => {
        const start = ctx.currentTime + i * 0.075;
        const tone = ctx.createOscillator(),
          gain = ctx.createGain();
        tone.type = 'triangle';
        tone.frequency.value = hz;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.07, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
        tone.connect(gain);
        gain.connect(ctx.destination);
        tone.start(start);
        tone.stop(start + 0.17);
        tone.onended = () => {
          tone.disconnect();
          gain.disconnect();
        };
      });
    } catch {
      /* Audio is optional even on restricted browsers. */
    }
  }
}
export const synth = new Synth();
