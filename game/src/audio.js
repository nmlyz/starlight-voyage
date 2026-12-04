// Sound, synthesized live with the Web Audio API.
// No audio files, no network: every beep is an oscillator built here.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    thrustGain: null,
    thrustOsc: null,
    padGain: null,
  };

  audio.ensure = () => {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      // A low bed of sound under everything, barely there.
      const pad = audio.ctx.createOscillator();
      pad.type = 'sine';
      pad.frequency.value = 55;
      const pad2 = audio.ctx.createOscillator();
      pad2.type = 'sine';
      pad2.frequency.value = 82.5;
      audio.padGain = audio.ctx.createGain();
      audio.padGain.gain.value = 0.018;
      pad.connect(audio.padGain);
      pad2.connect(audio.padGain);
      audio.padGain.connect(audio.ctx.destination);
      pad.start();
      pad2.start();
      // Thrust rumble, silent until the engine burns.
      audio.thrustOsc = audio.ctx.createOscillator();
      audio.thrustOsc.type = 'sawtooth';
      audio.thrustOsc.frequency.value = 48;
      audio.thrustGain = audio.ctx.createGain();
      audio.thrustGain.gain.value = 0;
      audio.thrustOsc.connect(audio.thrustGain);
      audio.thrustGain.connect(audio.ctx.destination);
      audio.thrustOsc.start();
      return true;
    } catch (err) {
      return false;
    }
  };

  audio.setMuted = (muted) => {
    audio.muted = muted;
    if (audio.ctx) audio.ctx.suspend();
    if (!muted && audio.ctx) audio.ctx.resume();
  };

  audio.setThrust = (on) => {
    if (!audio.ctx || !audio.thrustGain) return;
    const target = on && !audio.muted ? 0.05 : 0;
    audio.thrustGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
  };

  function blip(freq, dur, type, vol, slideTo) {
    if (!audio.ctx || audio.muted) return;
    const now = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  audio.ping = () => { audio.ensure(); blip(880, 0.5, 'sine', 0.1, 440); };
  audio.chime = () => {
    audio.ensure();
    blip(523, 0.35, 'sine', 0.12);
    setTimeout(() => blip(784, 0.5, 'sine', 0.12), 110);
  };
  audio.clunk = () => { audio.ensure(); blip(160, 0.25, 'square', 0.08, 90); };
  audio.alarm = () => {
    audio.ensure();
    blip(220, 0.3, 'sawtooth', 0.1, 180);
    setTimeout(() => blip(220, 0.3, 'sawtooth', 0.1, 180), 220);
  };
  audio.win = () => {
    audio.ensure();
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.6, 'sine', 0.12), i * 140));
  };
  return audio;
}
