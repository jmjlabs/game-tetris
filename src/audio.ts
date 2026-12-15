export class TetrisAudio {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public toggle(): boolean {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public playMove(): void {
    this.beep(280, 0.025, "triangle", 0.04);
  }

  public playRotate(): void {
    this.beep(420, 0.035, "sine", 0.06);
  }

  public playLock(): void {
    this.beep(190, 0.05, "square", 0.05);
  }

  public playLineClear(lines: number): void {
    const freq = lines >= 4 ? 740 : 540;
    this.beep(freq, 0.14, "triangle", 0.09);
  }

  public playGameOver(): void {
    this.beep(140, 0.22, "sawtooth", 0.09);
  }

  private beep(freq: number, duration: number, type: OscillatorType, gainVal: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }
}
