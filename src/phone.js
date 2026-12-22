// The phone's page: camera, finding the screen, drawing her over it, and the hand that picks her up.
import { W, H, Tracker, Clock, project } from './pose.js';
import { THREE, buildScene, Story, SIZE, deskUnder } from './scene.js';
import { sound, wakeSound } from './sound.js';
const $ = id => document.getElementById(id);

export async function phone({ onNews, send, linked, say, stats }) {
  wakeSound();
  say('Starting the camera…');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } }); }
  catch (e) { say(e.name === 'NotFoundError' ? 'No camera was found on this device.' : 'The camera is blocked. Allow it for this site in your browser settings, then press the button again. If this opened inside another app, open the link in your browser.'); return; }
  const v = $('vid'); v.srcObject = stream; await v.play();
  $('start').hidden = true; $('cam').hidden = false; $('dbg').hidden = !stats;
  navigator.wakeLock?.request('screen').catch(() => {});

  const gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, stencil: true }); gl.localClippingEnabled = true; gl.autoClear = false;
  const S = buildScene(true), cam = new THREE.PerspectiveCamera(); cam.matrixAutoUpdate = false;
  // two pictures take turns: one is on show while the next is being searched
  const pics = [0, 1].map(() => { const c = document.createElement('canvas'); return { c, x: c.getContext('2d', { alpha: false }), tex: null, at: 0 }; });
  const bg = new THREE.Scene(), bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false })); bg.add(bgMesh);
  const clock = new Clock();
  let vw = 0, vh = 0, work = 800, turn = 0, busy = false, fresh = false, speed = 0, lastMark = -9, lastSeen = -9, pose = null, sm = null, ms = 0, draws = 0, cams = 0, t0 = performance.now();

  const size = () => {
    vw = v.videoWidth; vh = v.videoHeight; pose = null;
    gl.setPixelRatio(1); gl.setSize(vw, vh, false);
    for (const p of pics) { p.c.width = vw; p.c.height = vh; p.tex?.dispose(); p.tex = new THREE.CanvasTexture(p.c); p.tex.colorSpace = THREE.SRGBColorSpace; p.tex.generateMipmaps = false; p.tex.minFilter = THREE.LinearFilter; }
  };
  // Once the screen is found, only the area around it is searched in the next picture.
  const area = (w, h, now) => {
    const all = { x: 0, y: 0, w, h, iw: w, ih: h };
    if (!pose || pose.coast || now - lastSeen > 0.25 || speed > 25) return all;
    const k = w / pose.w, pts = [[-8, 4.5], [8, 4.5], [8, -4.5], [-8, -4.5]].map(q => project(pose, q).map(n => n * k));
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), m = 0.14 * (Math.max(...xs) - Math.min(...xs)) + 8 + speed * 2;
    const x = Math.max(0, Math.floor(Math.min(...xs) - m)), y = Math.max(0, Math.floor(Math.min(...ys) - m));
    const iw = Math.min(w, Math.ceil(Math.max(...xs) + m)) - x, ih = Math.min(h, Math.ceil(Math.max(...ys) + m)) - y;
    return iw < 60 || ih < 60 ? all : { x, y, w, h, iw, ih };
  };

  let search;                                       // (bitmap, part) -> result, in a worker when there is one
  try {
    const wk = new Worker('worker.js'); let done;
    wk.onmessage = e => done(e.data);
    // no answer in 4 seconds means workers are blocked here: carry on without one
    search = (bmp, part, tiny) => new Promise((ok, no) => { const quit = setTimeout(no, 4000); done = r => { clearTimeout(quit); r.fail ? no() : ok(r); }; wk.onerror = no; wk.postMessage({ bmp, part, tiny }, [bmp, tiny]); });
  } catch { search = null; }
  const c2 = document.createElement('canvas'), x2 = c2.getContext('2d', { willReadFrequently: true }); let own;
  const c3 = document.createElement('canvas'), x3 = c3.getContext('2d', { willReadFrequently: true });
  const searchHere = (src, part, k, tw, th) => {
    if (c3.width !== tw || c3.height !== th) { c3.width = tw; c3.height = th; } x3.imageSmoothingQuality = 'medium'; x3.drawImage(src, 0, 0, tw, th);
    own ||= new Tracker(); c2.width = part.iw; c2.height = part.ih; const a = performance.now();
    x2.drawImage(src, part.x / k, part.y / k, part.iw / k, part.ih / k, 0, 0, part.iw, part.ih);
    return { hit: own.find(x2.getImageData(0, 0, part.iw, part.ih), part, x3.getImageData(0, 0, tw, th)), ms: performance.now() - a, f: own.fRatio, px: own.px };
  };

  const pump = async () => {
    if (busy || !fresh || !v.videoWidth) return;
    busy = true; fresh = false;
    if (v.videoWidth !== vw || v.videoHeight !== vh) size();
    const p = pics[turn ^= 1], now = performance.now() / 1000, k = Math.min(1, work / Math.max(vw, vh)), part = area(Math.round(vw * k), Math.round(vh * k), now);
    p.x.drawImage(v, 0, 0); p.at = now;
    const s8 = 100 / Math.max(vw, vh), tw = Math.round(vw * s8), th = Math.round(vh * s8);   // the tiny copy that shows how the phone turned
    let res;
    if (search) try { res = await search(await createImageBitmap(p.c, part.x / k, part.y / k, part.iw / k, part.ih / k, { resizeWidth: part.iw, resizeHeight: part.ih, resizeQuality: 'low' }), part, await createImageBitmap(p.c, { resizeWidth: tw, resizeHeight: th, resizeQuality: 'medium' })); } catch { search = null; }
    res ||= searchHere(p.c, part, k, tw, th);
    busy = false; pump();                           // start on the next picture, then show this one
    show(p, res);
  };
  /* touching: grab, carry, throw */
  const story = new Story(), view = $('view'); let held = null, been = [], learned = false, told = 0, last;
  // another phone may be playing too: follow what it does, unless she is in this hand
  onNews(n => { if (!held && clock.off !== null) { const now = performance.now() / 1000; story.hear(n, clock.time(now), now); } });
  send({ k: 'hi' }); setInterval(() => send({ k: 'hi' }), 8000);
  const toPic = e => { const b = view.getBoundingClientRect(), k = Math.max(b.width / vw, b.height / vh); return [(e.clientX - b.left - b.width / 2) / k + vw / 2, (e.clientY - b.top - b.height / 2) / k + vh / 2]; };
  const say3 = (k, p, q) => { const at = clock.time(performance.now() / 1000), n = { k, at, ...(p && { p: p.toArray(), q: q.toArray() }) }; if (k !== 'held' || !held?.told) story.hear(n, at, performance.now() / 1000); send(n); if (p) setTimeout(() => send(n), 150); };
  const handSpot = ([u, w]) => {                   // the point in front of the phone that lies under the finger
    const D = Math.max(5, Math.min(14, sm.t.z * 0.55)), f = pose.f;
    return new THREE.Vector3((u - pose.w / 2) / f * D, -(w - pose.h / 2) / f * D + SIZE * 0.06, -D);
  };
  const spotIn = e => { const [u, w] = toPic(e), k = pose.w / vw; return [u * k, w * k]; };
  view.addEventListener('pointerdown', e => {
    if (!pose || !vw) return; e.preventDefault(); wakeSound();
    const now = performance.now() / 1000, spot = spotIn(e);
    if (!held) {
      if (now - lastSeen > 0.5) return;
      // people aim at where it just was, so its last half second counts too
      const q = last?.p?.pos; if (!q) return;
      const near = [...been, q].map(b => { const c = b.clone().add(new THREE.Vector3(0, SIZE * 0.5, 0)).applyMatrix4(cam.matrixWorldInverse); return [Math.hypot(pose.w / 2 + c.x / -c.z * pose.f - spot[0], pose.h / 2 - c.y / -c.z * pose.f - spot[1]), -c.z]; }).sort((a, b) => a[0] - b[0])[0];
      if (near[0] > Math.max(0.15 * pose.w, SIZE * 0.6 * pose.f / near[1])) return;
      const c = q.clone().add(new THREE.Vector3(0, SIZE * 0.5, 0)).applyMatrix4(cam.matrixWorldInverse);
      held = { at: c.clone().add(new THREE.Vector3(0, -SIZE / 2, 0)), swing: 0, told: false }; say3('held'); held.told = true; told = now; learned = true; sound(700, 1300, 0.12); navigator.vibrate?.(25);
    }
    held.spot = spot; held.finger = e.pointerId; held.trail = [[e.timeStamp / 1000, ...spot]]; view.setPointerCapture?.(e.pointerId);
  });
  view.addEventListener('pointermove', e => { if (held?.finger !== e.pointerId) return; held.spot = spotIn(e); const now = e.timeStamp / 1000; held.trail.push([now, ...held.spot]); while (held.trail.length > 2 && now - held.trail[0][0] > 0.35) held.trail.shift(); });
  const letGo = e => {
    if (held?.finger !== e.pointerId) return; held.finger = null;
    const now = performance.now() / 1000, b = held.trail.at(-1), far = held.trail[0], a = held.trail.find(q => b[0] - q[0] <= 0.18 && q !== b) || far, late = e.timeStamp / 1000 - b[0] > 0.2, dt = late ? 1e3 : Math.max(0.016, b[0] - a[0]), vx = (b[1] - a[1]) / dt / pose.h, vy = (b[2] - a[2]) / dt / pose.h;
    if (now - lastMark > 0.7) { held.spot = [pose.w / 2, pose.h * 0.68]; return; }         // laptop out of sight: keep it in hand
    const from = held.at.clone().applyMatrix4(cam.matrixWorld);
    // a flick towards the screen, or upwards, is a throw, and so is letting go on top of it; anything else sets it down
    const aim = new THREE.Vector3((held.spot[0] + vx * pose.h * 0.12 - pose.w / 2) / pose.f, -(held.spot[1] + vy * pose.h * 0.12 - pose.h / 2) / pose.f, -1).transformDirection(cam.matrixWorld);
    const eye = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), k = -eye.z / aim.z;
    const mid = project(pose, [0, 0, 0]), low = project(pose, [0, -H / 2, 0]), one = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    const go = one(vx, vy), to = one(mid[0] - a[1], mid[1] - a[2]), high = one(mid[0] - low[0], mid[1] - low[1]);
    const edge = [[-8, 4.5], [8, 4.5], [8, -4.5], [-8, -4.5]].map(q => project(pose, q)), over = edge.every((c, i) => { const d = edge[(i + 1) % 4]; return (d[0] - c[0]) * (held.spot[1] - c[1]) - (d[1] - c[1]) * (held.spot[0] - c[0]) > 0; });
    const up = d => Math.max(d[0] * to[0] + d[1] * to[1], d[0] * high[0] + d[1] * high[1]) > 0.5, swept = Math.hypot(b[1] - far[1], b[2] - far[2]) / pose.h;
    const flick = !late && ((Math.hypot(vx, vy) > 0.28 && up(go)) || (swept > 0.14 && up(one(b[1] - far[1], b[2] - far[2]))));   // fast, or a long quick sweep
    held = null;
    if (over || flick) { const x = k > 0 ? eye.x + aim.x * k : 0; say3('fly', from, new THREE.Vector3(Math.max(-4.5, Math.min(4.5, x)), -4.5, -5)); sound(500, 1500, 0.35); }
    else { say3('drop', from, deskUnder(from)); setTimeout(() => sound(260, 120, 0.12, 'triangle'), 430); }
    navigator.vibrate?.(15);
  };
  view.addEventListener('pointerup', letGo); view.addEventListener('pointercancel', letGo);
  const show = (p, { hit, ms: m, f, px }) => {
    const now = performance.now() / 1000; ms += 0.15 * (m - ms); speed = px || 0;
    // the picture shown is the very one that was measured, so the dancer cannot slide against it
    if (hit) { if (!hit.coast) lastMark = p.at; clock.see(hit.tick, p.at); sm = smooth(p.at - lastSeen < 0.5 ? sm : null, hit.pose); pose = { ...hit.pose, coast: hit.coast }; lastSeen = p.at; }
    bgMesh.material.map = p.tex; p.tex.needsUpdate = true; gl.clear(); gl.render(bg, bgCam);
    const tracked = !!pose && p.at - lastSeen < 0.22;
    if (tracked) setCamera(cam, sm, pose);
    let hand = null;
    if (held && pose) {
      const want = handSpot(held.spot), dx = want.x - held.at.x; held.at.lerp(want, 0.45); held.swing += (Math.max(-0.7, Math.min(0.7, dx * 0.35)) - held.swing) * 0.3;
      const turn = new THREE.Quaternion().setFromRotationMatrix(cam.matrixWorld);
      hand = { t: now, swing: held.swing, pos: held.at.clone().applyMatrix4(cam.matrixWorld), quat: turn.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, Math.sin(now * 2) * 0.15, held.swing + Math.sin(now * 9) * 0.06))) };
      story.fresh = now; if (now - told > 1) { told = now; say3('held'); }
    }
    if (tracked || hand) { last = story.look(clock.time(p.at), p.at); if (last.p) { been.push(last.p.pos); if (been.length > 9) been.shift(); } else been = []; S.update(last, new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), hand, tracked); gl.render(S.scene, cam); }
    const tip = hand ? (p.at - lastMark < 0.7 ? 'Flick her back into the screen, or let go gently' : 'You are carrying her. Point at the computer and flick') : p.at - lastMark > 0.9 ? 'Point the camera at the computer screen' : learned ? '' : 'Touch her and drag';
    if ($('hint').textContent !== tip) { $('hint').textContent = tip; $('hint').hidden = !tip; }
    draws++; const el = performance.now() - t0;
    if (el > 1000) {
      const fps = draws * 1000 / el, cam30 = cams * 1000 / el; draws = cams = 0; t0 = performance.now();
      if (ms > 28 && work > 560) work -= 80;
      $('dbg').textContent = `${fps.toFixed(0)} fps · camera ${cam30.toFixed(0)} · ${ms.toFixed(0)} ms${search ? '' : ' (1)'} · ${hit ? (hit.coast ? 'moving' : hit.markers + '/4') + ' · ' + hit.pose.rms.toFixed(1) + 'px' : 'screen not found'} · ${linked() ? 'linked' : 'not linked'}`;
      window.__fps = fps;
    }
    if (stats) window.__state = { k: story.k, held: !!held, last, cam, pose, t: clock.time(p.at), hit: !!hit, ms, fps: window.__fps, f, vw, vh, work, worker: !!search, rms: pose?.rms };
  };
  let seen = 0;
  const next = (_, meta) => { if (meta) { cams += seen ? meta.presentedFrames - seen : 1; seen = meta.presentedFrames; } else cams++; fresh = true; pump(); arm(); };
  const arm = () => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(next) : requestAnimationFrame(() => next());
  arm();
}
// Steadies the picture when the hand is almost still, and lets go of that as soon as things really move.
// "Moving" is judged by what can be seen: how far the visible part of the screen shifted, in pixels.
export function smooth(prev, p) {
  const q = new THREE.Quaternion().setFromRotationMatrix(m4(p)), t = new THREE.Vector3(...p.t);
  if (!prev) return { q, t };
  const at = (Q, T, x, y) => { const v = new THREE.Vector3(x, y, 0).applyQuaternion(Q).add(T); return [v.x / v.z * p.f, v.y / v.z * p.f]; };
  let sum = 0, n = 0;
  for (let x = -8; x <= 8; x += 4) for (const y of [-4.5, 0, 4.5]) { const a = at(q, t, x, y); if (Math.abs(a[0]) > p.w / 2 || Math.abs(a[1]) > p.h / 2) continue; const b = at(prev.q, prev.t, x, y); sum += Math.hypot(a[0] - b[0], a[1] - b[1]); n++; }
  const d = n ? sum / n / p.w * 450 : 9, e = Math.min(1, Math.max(0, (d - 0.4) / 2.6)), k = 0.15 + 0.85 * e * e * (3 - 2 * e);
  return { q: prev.q.clone().slerp(q, k), t: prev.t.clone().lerp(t, k) };
}
const m4 = ({ R }) => new THREE.Matrix4().set(R[0][0], R[0][1], R[0][2], 0, R[1][0], R[1][1], R[1][2], 0, R[2][0], R[2][1], R[2][2], 0, 0, 0, 0, 1);
export function setCamera(cam, s, p) {
  const view = new THREE.Matrix4().makeRotationFromQuaternion(s.q).setPosition(s.t).premultiply(new THREE.Matrix4().makeScale(1, -1, -1));
  cam.matrixWorldInverse.copy(view); cam.matrixWorld.copy(view).invert(); cam.matrixWorldAutoUpdate = false;
  const n = Math.max(1, Math.min(2.4, s.t.z * 0.1)), x = n * p.w / 2 / p.f, y = n * p.h / 2 / p.f; cam.projectionMatrix.makePerspective(-x, x, y, -y, n, 160); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}
