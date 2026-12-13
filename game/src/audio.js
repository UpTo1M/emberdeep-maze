// Tiny WebAudio synth: footsteps, coin chimes, torch whoosh, gate and fanfare.
// No audio files — every sound is a few oscillators, so the game stays offline.
let ctx = null;
function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type, gain, slideTo) {
  const ac = ensure(); if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  amp.gain.setValueAtTime(gain, ac.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(amp); amp.connect(ac.destination);
  osc.start(); osc.stop(ac.currentTime + dur);
}
export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.04); },
  bump() { tone(90, 0.08, 'square', 0.05, 60); },
  coin(mult = 1) { const base = 880 * (1 + (mult - 1) * 0.12); tone(base, 0.09, 'sine', 0.12); setTimeout(() => tone(base * 1.5, 0.14, 'sine', 0.1), 60); },
  torch() { tone(300, 0.3, 'sawtooth', 0.05, 900); },
  key() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'sine', 0.12), i * 90)); },
  gate() { tone(140, 0.5, 'sawtooth', 0.08, 70); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.14), i * 120)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.12), i * 140)); },
  click() { tone(660, 0.05, 'sine', 0.08); },
};
