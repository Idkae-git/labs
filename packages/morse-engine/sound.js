export class Sound {
  start() {
    if (!this.ctx) this.ctx = new AudioContext();
    return this.ctx.resume();
  }
  tone(hz, when = 0, length = 0, volume = 0.12) {
    const ctx = this.ctx;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.004);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    let ended = false;
    function stop(end = ctx.currentTime) {
      if (ended) return;
      ended = true;
      gain.gain.setTargetAtTime(0, end, 0.003);
      osc.stop(end + 0.025);
    }
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    if (length) stop(start + length);
    return stop;
  }
  close() {
    this.ctx?.close();
    this.ctx = null;
  }
}
