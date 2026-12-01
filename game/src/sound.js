// Tiny WebAudio sound effects, no audio files: a few oscillator blips for gathering,
// building, eating, bites, the wolves' howl and the dawn. Silent until the first user
// gesture creates the audio context (headless screenshots stay silent, as they should).
export function createSound() {
  let ctx = null;

  function ensure() {
    if (ctx !== null) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (ac === null) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.08, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  return {
    unlock() {
      ensure();
    },
    gather() {
      tone(520, 0.07, 'triangle', 0.06);
      tone(780, 0.06, 'triangle', 0.05);
    },
    eat() {
      tone(440, 0.09, 'sine', 0.07, 660);
    },
    build() {
      tone(180, 0.14, 'square', 0.06, 120);
      tone(320, 0.1, 'triangle', 0.05);
    },
    hit() {
      tone(140, 0.2, 'sawtooth', 0.09, 70);
    },
    wolfKill() {
      tone(300, 0.12, 'square', 0.06, 90);
    },
    howl() {
      tone(620, 0.9, 'sine', 0.05, 380);
    },
    dawn() {
      tone(523, 0.16, 'sine', 0.06);
      tone(659, 0.16, 'sine', 0.06);
      tone(784, 0.3, 'sine', 0.07);
    },
    win() {
      tone(523, 0.2, 'triangle', 0.07);
      tone(659, 0.2, 'triangle', 0.07);
      tone(784, 0.2, 'triangle', 0.07);
      tone(1046, 0.45, 'triangle', 0.08);
    },
  };
}
