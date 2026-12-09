/* Lagoon Frenzy: Gone Fishing — Procedural Web Audio Synthesizer (SFX + BGM Buses) */
(function (root) {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.sfxEnabled = true;
      this.bgmEnabled = true;
      this.volume = 0.75;
      this.suspended = false;
      this.bgmTimer = null;
      this.bgmStep = 0;
      this.shouldPlayBgm = () => false;
    }

    configure({ sfxEnabled, bgmEnabled, volume }) {
      if (typeof sfxEnabled === 'boolean') this.sfxEnabled = sfxEnabled;
      if (typeof bgmEnabled === 'boolean') this.bgmEnabled = bgmEnabled;
      if (typeof volume === 'number') this.volume = Math.max(0, Math.min(1, volume));
    }

    isMuted() {
      return !this.sfxEnabled && !this.bgmEnabled;
    }

    setSuspended(isHidden) {
      this.suspended = !!isHidden;
      if (!this.ctx) return;
      try {
        if (this.suspended && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        } else if (!this.suspended && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (_) {}
    }

    init() {
      if (!this.ctx && typeof window !== 'undefined') {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && !this.suspended && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    playTone(freq, type = 'sine', duration = 0.14, gainVal = 0.12, slideFreq = null, bus = 'sfx') {
      if (this.suspended) return;
      if (bus === 'sfx' && !this.sfxEnabled) return;
      if (bus === 'bgm' && !this.bgmEnabled) return;
      if (this.volume <= 0.01) return;
      this.init();
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const scaledGain = Math.max(0.002, gainVal * this.volume);
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (slideFreq) {
          osc.frequency.exponentialRampToValueAtTime(slideFreq, now + duration);
        }
        gain.gain.setValueAtTime(scaledGain, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
      } catch (_) {}
    }

    uiClick() {
      const jitter = 0.96 + Math.random() * 0.08;
      this.playTone(540 * jitter, 'sine', 0.045, 0.06, 720 * jitter);
    }

    splash() {
      const jitter = 0.92 + Math.random() * 0.16;
      this.playTone(320 * jitter, 'sine', 0.16, 0.11, 680 * jitter);
    }

    pop(comboLevel = 1) {
      // Escalate pitch softly along a major pentatonic scale during combo streaks
      const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
      const base = pentatonic[Math.min(pentatonic.length - 1, Math.max(0, comboLevel - 1))];
      const jitter = 0.985 + Math.random() * 0.03;
      this.playTone(base * jitter, 'triangle', 0.12, 0.14, base * 1.45 * jitter);
    }

    coin() {
      const jitter = 0.97 + Math.random() * 0.06;
      this.playTone(987.77 * jitter, 'sine', 0.09, 0.13);
      setTimeout(() => this.playTone(1318.5 * jitter, 'sine', 0.18, 0.13), 70);
    }

    factoryDone() {
      this.playTone(659.25, 'triangle', 0.1, 0.11, 783.99);
      setTimeout(() => this.playTone(987.77, 'sine', 0.16, 0.12), 75);
    }

    upgradeChime() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 'sine', 0.16, 0.12), idx * 65);
      });
    }

    bearWarn() {
      this.playTone(420, 'triangle', 0.1, 0.09, 310);
      setTimeout(() => this.playTone(420, 'triangle', 0.1, 0.09, 310), 140);
    }

    bearRoar() {
      const jitter = 0.94 + Math.random() * 0.12;
      this.playTone(150 * jitter, 'sawtooth', 0.28, 0.13, 85 * jitter);
    }

    cageHit() {
      const jitter = 0.94 + Math.random() * 0.12;
      this.playTone(440 * jitter, 'square', 0.08, 0.09, 640 * jitter);
    }

    frenzyChord() {
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      chord.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 'triangle', 0.28, 0.13), idx * 55);
      });
    }

    rescueChime() {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 'sine', 0.2, 0.13), idx * 90);
      });
    }

    fanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, 'triangle', 0.22, 0.15), idx * 110);
      });
    }

    startBgm(predicateFn) {
      if (typeof predicateFn === 'function') this.shouldPlayBgm = predicateFn;
      if (this.bgmTimer) return;
      const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 392.0, 329.63];
      this.bgmTimer = setInterval(() => {
        if (this.suspended || !this.bgmEnabled || !this.shouldPlayBgm()) return;
        const note = scale[this.bgmStep % scale.length];
        this.playTone(note, 'sine', 0.16, 0.032, null, 'bgm');
        this.bgmStep++;
      }, 420);
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { SoundEngine };
  } else {
    root.LagoonAudio = { SoundEngine };
  }
})(typeof window !== 'undefined' ? window : globalThis);
