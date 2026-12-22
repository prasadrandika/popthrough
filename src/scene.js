// The dancer's stage: her room behind the glass, and the 14-second leap. Both pages draw this same scene.
import * as THREE from 'three';
import { W, H, LOOP } from './pose.js';
import { dancer, TALL } from './dancer.js';

const RECLINE = 0.33;                               // how far the laptop lid leans back, radians
const HINGE = -H / 2 - 0.9;
const up = new THREE.Vector3(0, Math.cos(RECLINE), Math.sin(RECLINE)), fwd = new THREE.Vector3(0, -Math.sin(RECLINE), Math.cos(RECLINE));
const S = TALL, FLOOR = -H / 2, DEEP = -11;
const desk = (x, d, h = 0) => new THREE.Vector3(x, HINGE, 0).addScaledVector(fwd, d).addScaledVector(up, h);
const room = (x, z, h = 0) => new THREE.Vector3(x, FLOOR + h, z);

// [start, end, from, to, jump height, on the desk at the end?]
const P = { a: room(-2.5, -6), b: room(2.2, -7), c: room(0, -4), d1: desk(0.5, 5), d2: desk(-3.2, 6), d3: desk(3.4, 7), d4: desk(0, 5.5) };
const HOPS = [
  [0.3, 1.0, 'a', 'b', 1.8], [1.4, 2.1, 'b', 'c', 1.6],
  [3.2, 4.4, 'c', 'd1', 4.4],                       // out through the glass
  [5.2, 5.9, 'd1', 'd2', 2.2], [6.5, 7.3, 'd2', 'd3', 3], [8.1, 8.8, 'd3', 'd4', 2.2],
  [10.4, 11.6, 'd4', 'c', 4.8],                       // and back in
  [12.6, 13.3, 'c', 'a', 1.6],
];
const ease = x => x * x * (3 - 2 * x), clamp = x => Math.min(1, Math.max(0, x));

const at = v => typeof v === 'string' ? P[v] : v;

// Where she is, t seconds into a list of hops.
export function play(hops, t) {
  const pos = at(hops[0][2]).clone(); let sq = 1, spin = 0, air = 0;
  for (const [s, e, a, b, h, fall] of hops) {
    const A = at(a), B = at(b);
    if (t >= e) { pos.copy(B); const k = (t - e) / 0.35; if (k < 1) sq = 1 - 0.28 * Math.sin(k * Math.PI) * (1 - k * 0.5); continue; }
    if (t < s) { const k = (t - s + 0.3) / 0.3; if (k > 0) sq = 1 - 0.3 * Math.sin(k * Math.PI / 2); break; }
    const k = (t - s) / (e - s), arc = 4 * k * (1 - k);
    pos.lerpVectors(A, B, fall ? k * k : k).addScaledVector(A.z > 0 && B.z > 0 ? up : new THREE.Vector3(0, 1, 0), h * arc);
    sq = 1 + 0.22 * arc; air = arc;
    if (h > 4) spin = ease(clamp(A.z < 0 ? k * 1.8 - 0.8 : k * 1.8)) * Math.PI * 2; break;   // spin only on the near side of the glass
  }
  // stand upright on whatever is underneath: the room floor, or the desk once outside
  return { pos, sq, spin, air, tilt: ease(clamp((pos.z + 1) / 4)) * RECLINE };
}
const crossings = (hops, end) => { const out = []; for (let t = 0, z = null; t < end; t += 0.01) { const p = play(hops, t).pos; if (z !== null && (p.z > 0) !== (z > 0)) out.push([t, p.x, p.y + S / 2]); z = p.z; } return out; };

// What is happening now. Both devices keep one and give it the same news, so both show the same thing.
export class Story {
  constructor() { this.k = 'loop'; this.fresh = 0; this.start = 0; this.end = 0; this.loopRings = crossings(HOPS, LOOP); this.rings = []; }
  // news: {k, at: shared clock when it happened, p: place let go, q: where it is headed}
  hear(news, clock, now) {
    const ok = v => Array.isArray(v) && v.length === 3 && v.every(n => Number.isFinite(n) && Math.abs(n) < 500);
    if (!news || !['held', 'fly', 'drop'].includes(news.k) || !Number.isFinite(news.at)) return;
    if (news.k !== 'held' && !(ok(news.p) && ok(news.q))) return;
    const ago = ((clock - news.at) % LOOP + LOOP * 1.5) % LOOP - LOOP / 2;
    this.fresh = now; if (news.k === 'held' && this.k === 'held') return;
    this.k = news.k; this.start = now - ago; this.rings = [];
    if (news.k === 'held') return;
    const a = new THREE.Vector3(...news.p), b = new THREE.Vector3(...news.q);
    if (news.k === 'fly') { this.hops = [[0, 0.8, a, b, 2.4], [0.8, 1.15, b, b, 0.9], [2.2, 2.6, b, b, 1.4], [4, 4.8, b, 'a', 1.8]]; this.end = 5.2; }
    else { this.hops = [[0, 0.45, a, b, 0, 1], [0.45, 0.8, b, b, 0.8], [2.6, 3, b, b, 1.5], [5, 5.4, b, b, 1.5], [8, 9.2, b, 'c', 4.8], [10.2, 10.9, 'c', 'a', 1.6]]; this.end = 11.3; }
    this.rings = crossings(this.hops, this.end);
  }
  look(clock, now) {
    if (this.k === 'loop') return { p: play(HOPS, clock), t: clock, rings: this.loopRings };
    const t = Math.max(0, now - this.start);
    if (this.k === 'held') {
      if (now - this.fresh < 4) return { p: null, t, rings: [] };
      this.k = 'fly'; this.end = 0; this.start = now; return this.look(clock, now);   // that phone has gone quiet: she finds her own way home
    }
    if (t < this.end) return { p: play(this.hops, t), t, rings: this.rings };
    const u = (t - this.end) % LOOP; return { p: play(HOPS, u), t: u, rings: this.loopRings };
  }
}
export const SIZE = S;
export const deskUnder = v => { const o = v.clone().sub(new THREE.Vector3(0, HINGE, 0)); return desk(Math.max(-9, Math.min(9, v.x)), Math.max(2.5, Math.min(10, o.dot(fwd)))); };


function blob() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(0.5, 'rgba(0,0,0,.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// window=true: only what lies behind the glass is limited to the screen's outline (phone). false: laptop page.
export function buildScene(phone) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#7a6a9a', 2.1));
  const sun = new THREE.DirectionalLight('#fff4dd', 2.4); sun.position.set(-5, 12, 14); scene.add(sun);
  const st = phone ? { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc } : {};

  const behind = new THREE.Group(); scene.add(behind);   // everything seen through the glass
  if (phone) {
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.012, H * 1.012), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp }));
    hole.renderOrder = 1; behind.add(hole);
  }
  const wall = (w, h, c, pos, rot) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ color: c, ...st })); m.position.set(...pos); m.rotation.set(...rot); m.renderOrder = 2; behind.add(m); };
  const q = Math.PI / 2, mid = DEEP / 2;
  wall(W, H, '#3f8fd6', [0, 0, DEEP], [0, 0, 0]);
  wall(W, -DEEP, '#e9574f', [0, FLOOR, mid], [-q, 0, 0]);
  wall(W, -DEEP, '#cfe9ff', [0, H / 2, mid], [q, 0, 0]);
  wall(-DEEP, H, '#2f74b8', [-W / 2, 0, mid], [0, q, 0]);
  wall(-DEEP, H, '#2f74b8', [W / 2, 0, mid], [0, -q, 0]);
  const line = new THREE.MeshLambertMaterial({ color: '#d4463f', depthTest: false, depthWrite: false, ...st });
  for (let i = 1; i < 6; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.12), line); m.position.set(0, FLOOR + 0.02, DEEP * i / 6); m.rotation.x = -q; m.renderOrder = 3; behind.add(m); }

  const inside = dancer(new THREE.Plane(new THREE.Vector3(0, 0, -1), 0), st); behind.add(inside);
  const near = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), outside = phone ? dancer(near, {}) : null; if (outside) scene.add(outside);
  const shMat = o => new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, ...o });
  const shIn = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), shMat(st)); shIn.renderOrder = 4; shIn.rotation.x = -q; behind.add(shIn);
  const shOut = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), shMat({})); shOut.renderOrder = 4; shOut.rotation.x = -q + RECLINE; if (phone) scene.add(shOut);
  // rings that spread over the glass when it is crossed
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthTest: false, ...st })); m.renderOrder = 6; behind.add(m); return m; });

  return {
    scene,
    // now: from Story.look. eye: where the phone is, so she can look at it.
    // held: {pos, quat} while it is between the fingers. tracked: false when the laptop is out of sight.
    update({ p, t, rings: hits }, eye, held, tracked = true) {
      behind.visible = tracked; inside.visible = !!p; shIn.visible = !!p; shOut.visible = !!p; near.constant = held ? 1e4 : 0;
      rings.forEach((r, i) => { r.material.opacity = 0; for (const [ct, x, y] of hits) { const k = (t - ct - i * 0.13) / 0.9; if (k > 0 && k < 1) { r.position.set(x, Math.max(-3, Math.min(3, y)), 0); r.scale.setScalar(1 + k * 6); r.material.opacity = (1 - k) * 0.8; } } });
      if (outside) outside.visible = !!(p || held);
      if (held) { outside.position.copy(held.pos); outside.quaternion.copy(held.quat); outside.act({ t: held.t, held: true, swing: held.swing }); return; }
      if (!p) return;
      let yaw = Math.sin(t * 0.9) * 0.2, lookUp = 0; const out = clamp(p.tilt / RECLINE), low = clamp((1 - p.sq) / 0.3);
      if (out > 0.9 && !p.air) yaw += Math.PI * 2 * ease(clamp((t % 4.5 - 3) / 1.1));             // a full turn now and then
      if (eye && p.pos.z > 0) { const k = ease(clamp(p.pos.z / 3)), v = eye.clone().sub(p.pos), f = v.dot(fwd), u = v.dot(up) - S * 0.6; yaw += k * Math.atan2(v.x, f); lookUp = k * Math.max(0, Math.atan2(u, Math.hypot(f, v.x))); }
      inside.visible = p.pos.z < 3; if (outside) outside.visible = p.pos.z > -3;      // draw both halves only while she is in the glass
      for (const g of [inside, outside]) if (g?.visible) { g.position.copy(p.pos); g.rotation.set(p.tilt, 0, 0); g.rotateY(p.spin + yaw); g.act({ t, air: p.air, low, out, up: lookUp, whirl: out > 0.9 && !p.air ? Math.sin(Math.PI * clamp((t % 4.5 - 3) / 1.1)) : 0 }); }
      shIn.position.set(p.pos.x, FLOOR + 0.04, p.pos.z); shIn.material.opacity = p.pos.z < 0 ? 0.9 - 0.6 * p.air : 0;
      const o = p.pos.clone().sub(new THREE.Vector3(0, HINGE, 0)), d = o.dot(fwd), h = o.dot(up);
      shOut.position.copy(desk(p.pos.x, d, 0.03)); shOut.material.opacity = clamp((d - 1) / 2) * clamp(1 - h / 9);
    },
  };
}
export { THREE };
