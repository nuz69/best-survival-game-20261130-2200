// Synthesised Sound Effects using Web Audio API for MARA — Last Light on Ember Isle

export function createSound() {
  let ctx = null;
  let unlocked = false;

  function initContext() {
    if (!ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function unlock() {
    unlocked = true;
    initContext();
  }

  function canPlay() {
    if (!unlocked && ctx && ctx.state !== 'running') return false;
    if (!ctx) initContext();
    return ctx && ctx.state === 'running';
  }

  function playTone(freqStart, freqEnd, type, duration, gainStart = 0.15, gainEnd = 0.001) {
    if (!canPlay()) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;

      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), now + duration);
      }

      gain.gain.setValueAtTime(gainStart, now);
      gain.gain.exponentialRampToValueAtTime(gainEnd, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration);
    } catch (_) {
      // Ignore audio playback errors in restricted environments
    }
  }

  return {
    unlock,

    // Short bright blip for gathering
    gathering() {
      playTone(600, 900, 'sine', 0.06, 0.1, 0.001);
    },

    // Soft rising note for eating
    eaten() {
      playTone(320, 520, 'sine', 0.15, 0.12, 0.001);
    },

    // Low thunk for building
    built() {
      playTone(160, 50, 'triangle', 0.12, 0.25, 0.001);
    },

    // Harsh buzz for a bite
    bitten() {
      playTone(130, 70, 'sawtooth', 0.18, 0.3, 0.001);
    },

    // Short square blip for wolf driven off / torch hit
    wolfDrivenOff() {
      playTone(420, 210, 'square', 0.08, 0.15, 0.001);
    },

    // Long falling howl when night falls
    nightFalling() {
      playTone(480, 160, 'sine', 1.2, 0.2, 0.001);
    },

    // Rising arpeggio at dawn
    dawn() {
      if (!canPlay()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
      notes.forEach((freq, idx) => {
        setTimeout(() => {
          playTone(freq, freq, 'sine', 0.2, 0.12, 0.001);
        }, idx * 70);
      });
    },

    // Little triumph chord for winning
    win() {
      if (!canPlay()) return;
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      notes.forEach((freq, idx) => {
        setTimeout(() => {
          playTone(freq, freq * 1.01, 'triangle', 0.4, 0.15, 0.001);
        }, idx * 90);
      });
    },

    gameWon() {
      this.win();
    },
  };
}
