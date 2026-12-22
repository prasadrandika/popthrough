import { laptop } from './laptop.js';
import { phone } from './phone.js';
import { openLink, newKey, okKey } from './link.js';
import { wakeSound } from './sound.js';
import qrcode from 'qrcode-generator';
import { THREE } from './scene.js';
import { dancer } from './dancer.js';
import * as testkit from './testkit.js';
const $ = id => document.getElementById(id), stats = new URLSearchParams(location.search).has('stats');

// a phone arrives with the key in the address (#k=…); a computer makes one
const given = location.hash.match(/^#k=(.+)$/)?.[1], hand = okKey(given) || matchMedia('(pointer:coarse) and (hover:none)').matches;
let key = okKey(given) ? given : null;
if (!hand) { try { key = sessionStorage.k; } catch {} if (!okKey(key)) key = newKey(); try { sessionStorage.k = key; } catch {} }

let hear = () => {}, heard = -1e9, sender = null;
const net = { onNews: f => { hear = f; }, send: m => sender?.(m).catch(() => {}), linked: () => performance.now() - heard < 20000 };
const relays = stats && location.hostname === '127.0.0.1' && new URLSearchParams(location.search).get('relay');     // for tests
if (key) openLink(key, m => { heard = performance.now(); hear(m); if (!hand) greeted(); }, relays ? [relays] : undefined).then(s => { sender = s; if (hand) net.send({ k: 'hi' }); }).catch(() => {});

let greeted = () => {};
const can3d = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (!can3d) {
  $('start').hidden = false; $('poster').hidden = $('go').hidden = $('haslink').hidden = true;
  $('msg').textContent = 'This browser cannot draw 3D graphics (WebGL is off or missing). Try another browser, or turn on hardware acceleration in its settings.';
} else if (hand) {
  $('start').hidden = false; $('nolink').hidden = !!key; $('haslink').hidden = !key;
  poster();
  $('go').onclick = () => { stopPoster = true; phone({ ...net, stats, say: s => { $('msg').textContent = s; } }); };
} else {
  laptop(net);
  const q = qrcode(0, 'M'); q.addData(location.origin + location.pathname + location.search + '#k=' + key); q.make();
  $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 12, scalable: true }); $('qr').firstElementChild.setAttribute('aria-label', 'QR code that opens this page on your phone');
  $('card').hidden = false;
  greeted = () => { greeted = () => {}; $('card').hidden = true; $('joined').hidden = false; setTimeout(() => { $('joined').hidden = true; }, 3500); };
  $('hide').onclick = () => { $('card').hidden = true; };
  const full = () => { wakeSound(); if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
  $('full').onclick = full;
  addEventListener('keydown', e => { if (e.key === 'f') full(); if (e.key === 'q') $('card').hidden = !$('card').hidden; });
  addEventListener('pointerdown', wakeSound, { once: true });
}

// she dances on the phone's first page
let stopPoster = false;
function poster() {
  const c = $('poster'), gl = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true }), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 1, 60);
  gl.localClippingEnabled = true; s.add(new THREE.HemisphereLight('#fff', '#7a6a9a', 2.1)); const d = new THREE.DirectionalLight('#fff4dd', 2.4); d.position.set(-5, 12, 14); s.add(d);
  const she = dancer(new THREE.Plane(new THREE.Vector3(0, 0, 1), 1e4), {}); s.add(she); const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const draw = now => {
    if (stopPoster) { gl.dispose(); return; }
    const b = c.getBoundingClientRect(), r = Math.min(devicePixelRatio, 2); if (c.width !== Math.round(b.width * r)) gl.setPixelRatio(r), gl.setSize(b.width, b.height, false);
    cam.aspect = b.width / b.height; cam.position.set(0, 4, Math.max(19.5, 19.5 / cam.aspect)); cam.lookAt(0, 2.75, 0); cam.updateProjectionMatrix();
    const t = still ? 1.55 : now / 1000; she.rotation.y = Math.sin(t * 0.7) * 0.35; she.act({ t, air: 0, low: 0, out: 1 }); gl.render(s, cam); if (!still) requestAnimationFrame(draw);
  }; requestAnimationFrame(draw);
}
if (stats) window.__t = testkit;
