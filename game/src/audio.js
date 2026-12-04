// Synthesised ship sounds: every beep and chime is made in code with the
// Web Audio API, so the game ships no audio files and needs no network.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    enabled: false,
  };
  audio.unlock = function unlock() {
    if (audio.enabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctx();
      audio.enabled = true;
    } catch {
      audio.enabled = false;
    }
  };
  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    return audio.muted;
  };
  function tone(freq, dur, type, gain, slideTo) {
    if (!audio.enabled || audio.muted || !audio.ctx) return;
    const t0 = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(audio.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  audio.blip = function blip() {
    tone(880, 0.07, 'sine', 0.05);
  };
  audio.scan = function scan() {
    tone(320, 0.55, 'sine', 0.06, 1180);
  };
  audio.surveyTick = function surveyTick() {
    tone(1200, 0.05, 'square', 0.025);
  };
  audio.discovery = function discovery() {
    tone(523, 0.16, 'sine', 0.07);
    setTimeout(() => tone(784, 0.2, 'sine', 0.07), 120);
    setTimeout(() => tone(1046, 0.3, 'sine', 0.06), 260);
  };
  audio.thud = function thud() {
    tone(90, 0.18, 'triangle', 0.12, 45);
  };
  audio.alarm = function alarm() {
    tone(440, 0.14, 'square', 0.05, 330);
    setTimeout(() => tone(440, 0.14, 'square', 0.05, 330), 180);
  };
  audio.win = function win() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => setTimeout(() => tone(n, 0.35, 'sine', 0.07), i * 140));
  };
  return audio;
}
