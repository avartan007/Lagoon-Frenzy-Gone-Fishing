/* Procedural Web Audio SFX + Music Bed + Synchronously Unlocked Kokoro-82M Voiceover with Auto-Ducking */

const VO_WINDOWS: Array<[number, number]> = [
  [0.4, 5.95],
  [6.4, 13.5],
  [14.0, 21.1],
  [21.6, 28.6],
  [29.0, 33.7]
];

const VO_LEAD_SEC = 0;

interface ScheduledCue {
  id: string;
  at: number;
  kind: 'click' | 'whoosh' | 'impact' | 'chime' | 'pop';
}

const CUES: ScheduledCue[] = [
  { id: 'c_intro_whoosh', at: 5.9, kind: 'whoosh' },
  { id: 'c_pond_pop1', at: 8.6, kind: 'pop' },
  { id: 'c_pond_click', at: 10.6, kind: 'click' },
  { id: 'c_split_whoosh', at: 13.6, kind: 'whoosh' },
  { id: 'c_frenzy_chime', at: 17.8, kind: 'chime' },
  { id: 'c_night_impact', at: 21.25, kind: 'impact' },
  { id: 'c_outro_whoosh', at: 28.25, kind: 'whoosh' },
  { id: 'c_outro_chime', at: 28.65, kind: 'chime' }
];

export class FilmAudioController {
  private ctx: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private voEl: HTMLAudioElement | null = null;
  private muted = true;
  private firedCues = new Set<string>();
  private lastChordStep = -1;
  private lastT = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const audio = new Audio('/film-vo.mp3');
      audio.preload = 'auto';
      audio.muted = true;
      audio.crossOrigin = 'anonymous';
      this.voEl = audio;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.16;
      this.musicBus.connect(this.ctx.destination);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 0.24;
      this.sfxBus.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /* Must be called synchronously inside a user click gesture (Safari/Chrome autoplay gate) */
  public unlockAndSetMuted(nextMuted: boolean, currentT: number, playing: boolean): void {
    this.muted = nextMuted;
    if (!nextMuted) {
      this.ensureContext();
      if (this.voEl) {
        this.voEl.muted = false;
        this.voEl.currentTime = Math.max(0, currentT + VO_LEAD_SEC);
        if (playing) {
          this.voEl.play().catch(() => {});
        }
      }
    } else if (this.voEl) {
      this.voEl.muted = true;
      this.voEl.pause();
    }
  }

  public syncPlayback(t: number, playing: boolean): void {
    if (t < this.lastT - 0.35) {
      this.firedCues.clear();
      this.lastChordStep = -1;
    }
    this.lastT = t;

    if (this.voEl) {
      if (!this.muted && playing) {
        const target = Math.max(0, t + VO_LEAD_SEC);
        if (Math.abs(this.voEl.currentTime - target) > 0.25) {
          this.voEl.currentTime = target;
        }
        if (this.voEl.paused) {
          this.voEl.play().catch(() => {});
        }
      } else if (!this.voEl.paused) {
        this.voEl.pause();
      }
    }

    if (this.muted || !playing) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.musicBus) return;

    /* Automatic music ducking (~58% reduction while Kokoro narrator speaks) */
    const speaking = VO_WINDOWS.some(([s, e]) => t >= s && t <= e);
    const targetMusicGain = speaking ? 0.065 : 0.165;
    this.musicBus.gain.setTargetAtTime(targetMusicGain, ctx.currentTime, 0.08);

    /* Warm maritime root+fifth plucked progression (every 2.0s) */
    const step = Math.floor(t / 2.0);
    if (step !== this.lastChordStep) {
      this.lastChordStep = step;
      const roots = [196.0, 220.0, 174.61, 146.83]; // G3, A3, F3, D3
      const root = roots[step % roots.length];
      this.playPluck(ctx, root, 0.9, 0.22);
      this.playPluck(ctx, root * 1.5, 0.75, 0.15, 0.12);
    }

    /* Trigger beat-synced SFX cues once per pass */
    for (const cue of CUES) {
      if (t >= cue.at && t < cue.at + 0.18 && !this.firedCues.has(cue.id)) {
        this.firedCues.add(cue.id);
        this.playCue(ctx, cue.kind);
      }
    }
  }

  public seek(t: number): void {
    this.firedCues.clear();
    for (const cue of CUES) {
      if (cue.at < t) this.firedCues.add(cue.id);
    }
    this.lastChordStep = Math.floor(t / 2.0);
    this.lastT = t;
    if (this.voEl) {
      this.voEl.currentTime = Math.max(0, t + VO_LEAD_SEC);
    }
  }

  private playPluck(ctx: AudioContext, freq: number, dur: number, vol: number, delay = 0): void {
    if (!this.musicBus) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.musicBus);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playCue(ctx: AudioContext, kind: ScheduledCue['kind']): void {
    if (!this.sfxBus) return;
    const now = ctx.currentTime;
    if (kind === 'click') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.055);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (kind === 'pop') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.11);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (kind === 'whoosh') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.24);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (kind === 'impact') {
      /* Cinema sub-bass drop for Night Plate wipe */
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.55);
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.65);
    } else if (kind === 'chime') {
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const t0 = now + i * 0.075;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.18, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);
        osc.connect(g);
        g.connect(this.sfxBus!);
        osc.start(t0);
        osc.stop(t0 + 0.38);
      });
    }
  }

  public dispose(): void {
    if (this.voEl) {
      this.voEl.pause();
      this.voEl.src = '';
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
