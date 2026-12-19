((DC) => {
  'use strict';

  /** Focus countdown timer with optional Web Audio completion chime. */
  class FocusTimer {
    constructor({ onTick, onComplete, isChimeEnabled }) {
      this.onTick = onTick;
      this.onComplete = onComplete;
      this.isChimeEnabled = isChimeEnabled;
      this.durationSec = 25 * 60;
      this.remainingSec = this.durationSec;
      this.running = false;
      this.linkedTitle = 'Focus';
      this._interval = null;
      this._lastStamp = null;
    }

    setDurationMinutes(minutes, title = 'Focus') {
      this.pause();
      this.durationSec = Math.max(60, Math.round(minutes * 60));
      this.remainingSec = this.durationSec;
      this.linkedTitle = title || 'Focus';
      this.emit();
    }

    toggle() {
      if (this.running) this.pause();
      else this.start();
    }

    start() {
      if (this.running) return;
      if (this.remainingSec <= 0) this.remainingSec = this.durationSec;
      this.running = true;
      this._lastStamp = Date.now();
      this._interval = setInterval(() => this.tick(), 500);
      this.emit();
    }

    pause() {
      if (!this.running) return;
      this.running = false;
      clearInterval(this._interval);
      this._interval = null;
      this.emit();
    }

    reset() {
      this.pause();
      this.remainingSec = this.durationSec;
      this.emit();
    }

    tick() {
      const now = Date.now();
      const elapsed = Math.floor((now - this._lastStamp) / 1000);
      if (elapsed < 1) return;
      this._lastStamp += elapsed * 1000;
      this.remainingSec = Math.max(0, this.remainingSec - elapsed);
      this.emit();

      if (this.remainingSec === 0) {
        this.pause();
        if (this.isChimeEnabled()) playChime();
        this.onComplete?.(this.linkedTitle);
      }
    }

    emit() {
      const mins = String(Math.floor(this.remainingSec / 60)).padStart(2, '0');
      const secs = String(this.remainingSec % 60).padStart(2, '0');
      this.onTick?.({
        formatted: `${mins}:${secs}`,
        running: this.running,
        linkedTitle: this.linkedTitle
      });
    }
  }

  function playChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.14;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.48);
      });
    } catch {
      // Ignore audio context autoplay restrictions
    }
  }

  DC.FocusTimer = FocusTimer;
})(window.DayCraft = window.DayCraft || {});
