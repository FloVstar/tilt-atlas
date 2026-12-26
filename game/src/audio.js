// audio.js — procedural Web Audio: rolling rumble, tilt creak, and a bell when a globe seats.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.rumble = null;
    this.lastSeated = 0;
  }

  ensure() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 48;
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      this.rumble = { osc, gain };
    } catch { /* audio is optional */ }
  }

  update(speed, tiltVelocity, seated) {
    if (!this.ctx || !this.rumble) return;
    const t = this.ctx.currentTime;
    const vol = Math.min(0.075, speed / 520 * 0.075 + Math.abs(tiltVelocity) * 0.01);
    this.rumble.gain.gain.setTargetAtTime(vol, t, 0.08);
    this.rumble.osc.frequency.setTargetAtTime(42 + speed * 0.09, t, 0.08);
    if (seated > this.lastSeated) {
      this.chime(seated);
    }
    this.lastSeated = seated;
  }

  chime(index) {
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(330 + index * 110, t);
      osc.frequency.exponentialRampToValueAtTime(660 + index * 110, t + 0.25);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.9);
    } catch { /* audio is optional */ }
  }
}
