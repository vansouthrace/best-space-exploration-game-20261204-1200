// Starlight Survey — bleeps and hums, synthesized, no audio files.
// One job: every sound the game makes, through the Web Audio oscillator.

/** Build the sound engine. The context starts on the first user gesture. */
export function createAudio() {
  return {
    ctx: null,
    muted: false,
    thrustOsc: null,
    thrustGain: null,
  };
}

/** Create (or resume) the AudioContext. Call from a user gesture. */
export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
  } catch (err) {
    audio.ctx = null;
  }
}

/** One short tone: frequency, length in seconds, shape and volume. */
function tone(audio, freq, seconds, type, volume, slideTo) {
  if (!audio.ctx || audio.muted) return;
  try {
    const t0 = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(volume || 0.08, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  } catch (err) {
    // Sound is garnish; a failed beep never breaks the game.
  }
}

/** Named sound effects, one per game event. */
export function playSound(audio, name) {
  if (!audio.ctx || audio.muted) return;
  if (name === 'scan') {
    tone(audio, 880, 0.12, 'sine', 0.07);
    tone(audio, 1320, 0.22, 'sine', 0.06, 1760);
  } else if (name === 'discover') {
    tone(audio, 523, 0.14, 'triangle', 0.09);
    tone(audio, 659, 0.14, 'triangle', 0.09);
    tone(audio, 784, 0.3, 'triangle', 0.1);
  } else if (name === 'mine') {
    tone(audio, 220, 0.1, 'square', 0.05);
    tone(audio, 330, 0.16, 'square', 0.05);
  } else if (name === 'sell') {
    tone(audio, 1046, 0.1, 'sine', 0.07);
    tone(audio, 1568, 0.2, 'sine', 0.06);
  } else if (name === 'refuel') {
    tone(audio, 440, 0.1, 'sine', 0.06, 660);
    tone(audio, 660, 0.18, 'sine', 0.06, 880);
  } else if (name === 'error') {
    tone(audio, 160, 0.18, 'sawtooth', 0.05, 110);
  } else if (name === 'click') {
    tone(audio, 660, 0.06, 'sine', 0.05);
  } else if (name === 'dock') {
    tone(audio, 392, 0.12, 'triangle', 0.07);
    tone(audio, 523, 0.2, 'triangle', 0.07);
  }
}

/** A soft engine hum while thrusting; call every frame with the thrust flag. */
export function updateThrustHum(audio, thrusting) {
  if (!audio.ctx || audio.muted) return;
  try {
    if (thrusting && !audio.thrustOsc) {
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(52, audio.ctx.currentTime);
      gain.gain.setValueAtTime(0.025, audio.ctx.currentTime);
      osc.connect(gain);
      gain.connect(audio.ctx.destination);
      osc.start();
      audio.thrustOsc = osc;
      audio.thrustGain = gain;
    } else if (!thrusting && audio.thrustOsc) {
      audio.thrustOsc.stop();
      audio.thrustOsc = null;
      audio.thrustGain = null;
    }
  } catch (err) {
    audio.thrustOsc = null;
  }
}
