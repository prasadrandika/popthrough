// Three little sounds, made on the spot.
let audio;
export const wakeSound = () => { try { audio ||= new AudioContext(); audio.resume(); } catch {} };
export function sound(from, to, time = 0.18, type = 'sine') {
  if (!audio || audio.state !== 'running') return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + time);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + time);
}
