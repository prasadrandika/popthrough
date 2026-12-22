// The computer's page: her room, the four marks the phone looks for, and the clock dots.
import { W, H, LOOP, TICKS, MARK, CENTERS, CODES, DOT, DOTS, gray } from './pose.js';
import { THREE, buildScene, Story } from './scene.js';
import { sound } from './sound.js';
const $ = id => document.getElementById(id);

const PALE = '#a4a4a4';                              // grey, not white: white glares and swallows the pattern in a dark room
function drawMarks() {
  const c = $('marks'), x = c.getContext('2d'), u = c.width / W;
  x.clearRect(0, 0, c.width, c.height);
  CENTERS.forEach(([mx, my], i) => {
    const n = 4, cell = MARK / 6, q = 0.36, X = v => Math.round((v + W / 2) * u), Y = v => Math.round((H / 2 - v) * u);
    const L = mx - MARK / 2, T = my + MARK / 2, rect = (a, b, w, h) => x.fillRect(X(a), Y(b), X(a + w) - X(a), Y(b - h) - Y(b));
    x.fillStyle = PALE; rect(L - q, T + q, MARK + 2 * q, MARK + 2 * q);
    x.fillStyle = '#000'; rect(L, T, MARK, MARK);
    x.fillStyle = PALE;
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (CODES[i] >> (15 - r * n - k) & 1) rect(L + (k + 1) * cell, T - (r + 1) * cell, cell, cell);
  });
}
function drawDots(tick) {
  const c = $('marks'), x = c.getContext('2d'), u = c.width / W, code = gray(tick), X = v => Math.round((v + W / 2) * u), Y = v => Math.round((H / 2 - v) * u);
  x.fillStyle = '#000'; x.fillRect(X(-3.1), 0, X(3.1) - X(-3.1), Y(H / 2 - 0.84));
  DOTS.forEach(([a, b], i) => { if (i === 0 || (i > 1 && code >> (7 - i) & 1)) { x.fillStyle = PALE; x.fillRect(X(a - DOT / 2), Y(b + DOT / 2), Math.round(DOT * u), Math.round(DOT * u)); } });
}
export function laptop({ onNews, send }) {
  $('stage').hidden = false;
  const story = new Story(), clockNow = () => window.__clock ?? performance.now() / 1000;
  let key = '';
  onNews(n => { if (n.k === 'hi') { send({ k: 'here' }); return; } story.hear(n, clockNow() % LOOP, clockNow()); const k = n?.k + n?.at; if (k !== key) { key = k; if (n?.k === 'held') sound(700, 1300, 0.12); if (n?.k === 'fly') setTimeout(() => sound(300, 900, 0.3, 'triangle'), 400); } });
  window.__story = story;
  navigator.wakeLock?.request('screen').catch(() => {});
  const gl = new THREE.WebGLRenderer({ canvas: $('lap'), antialias: true }); gl.localClippingEnabled = true;
  const S = buildScene(false), eye = 26, near = 1, cam = new THREE.PerspectiveCamera();
  cam.position.z = eye; cam.projectionMatrix.makePerspective(-W / 2 / eye, W / 2 / eye, H / 2 / eye, -H / 2 / eye, near, 80); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const fit = () => { const b = $('box').getBoundingClientRect(), d = Math.min(devicePixelRatio, 2); gl.setPixelRatio(d); gl.setSize(b.width, b.height, false); $('marks').width = b.width * d; $('marks').height = b.height * d; last = -1; };
  let last = -1; new ResizeObserver(fit).observe($('box'));
  const draw = t => { S.update(story.look(t, clockNow())); gl.render(S.scene, cam); const k = Math.floor(t / LOOP * TICKS) % TICKS; if (last < 0) drawMarks(); if (k !== last) drawDots(last = k); };
  window.__draw = draw;
  const loop = () => { if (window.__stop) return; draw(clockNow() % LOOP); requestAnimationFrame(loop); }; loop();
}
