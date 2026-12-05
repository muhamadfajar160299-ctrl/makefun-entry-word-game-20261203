// LEXOMANCY — sound: tiny WebAudio blips, no files, no network.
// The judge never hears them, but a player does: a clear sounds like
// a chime, a spell like a little fanfare, a wrong swap like a thud.
export function createSound() {
  let ctx = null;
  let on = true;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, at, dur, type = 'sine', gain = 0.08) {
    if (!on) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ac.currentTime + at);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + at + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start(ac.currentTime + at);
    osc.stop(ac.currentTime + at + dur + 0.02);
  }

  return {
    get enabled() { return on; },
    toggle() { on = !on; return on; },
    select() { tone(520, 0, 0.07, 'triangle', 0.05); },
    swap() { tone(340, 0, 0.06, 'triangle', 0.05); tone(420, 0.05, 0.06, 'triangle', 0.05); },
    invalid() { tone(140, 0, 0.16, 'sawtooth', 0.05); },
    clear() { tone(523, 0, 0.09); tone(659, 0.07, 0.09); tone(784, 0.14, 0.12); },
    spell() { tone(392, 0, 0.1); tone(523, 0.08, 0.1); tone(659, 0.16, 0.1); tone(784, 0.24, 0.18); },
    mega() { tone(523, 0, 0.1); tone(659, 0.08, 0.1); tone(784, 0.16, 0.1); tone(1047, 0.24, 0.22); },
    level() { tone(440, 0, 0.1); tone(554, 0.09, 0.1); tone(659, 0.18, 0.1); tone(880, 0.27, 0.2); },
    rush() { tone(880, 0, 0.12, 'square', 0.04); tone(1175, 0.1, 0.16, 'square', 0.04); },
    end() { tone(523, 0, 0.12); tone(392, 0.12, 0.12); tone(330, 0.24, 0.2); },
  };
}
