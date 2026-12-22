// The dancer: an original grown-up figure, about ten centimetres tall on a real desk. Everything is drawn here in code.
// Feet at the origin, facing +z, TALL units high (drawn at 4.7 and scaled).
import * as THREE from 'three';
export const TALL = 5.7;
const SKIN = '#c98a63', DRESS = '#e6236e', GOLD = '#f4b63c', HAIR = '#1d1220';
const V = (x, y, z) => new THREE.Vector3(x, y, z), smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// A face painted on the front of the head.
function face(closed) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d'); x.scale(1, 2);
  x.fillStyle = SKIN; x.fillRect(0, 0, 1024, 512);
  x.translate(256, 292); x.scale(1.3, 1.26); x.translate(-256, -292);
  const cx = 256, glow = (X, Y, r, col) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.fillRect(X - r, Y - r, 2 * r, 2 * r); };
  glow(cx - 62, 306, 34, 'rgba(226,82,82,.42)'); glow(cx + 62, 306, 34, 'rgba(226,82,82,.42)'); glow(cx, 292, 13, 'rgba(255,225,195,.5)');
  for (const s of [-1, 1]) {
    x.save(); x.translate(cx + s * 41, 268); x.scale(s, 1);
    glow(2, -8, 32, 'rgba(120,40,80,.38)');
    if (closed) { x.strokeStyle = '#24121c'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(-20, 0); x.quadraticCurveTo(2, 13, 25, -3); x.stroke(); }
    else {
      x.beginPath(); x.moveTo(-21, 4); x.quadraticCurveTo(-4, -19, 25, -6); x.quadraticCurveTo(10, 15, -21, 4); x.closePath(); x.fillStyle = '#fffaf5'; x.fill(); x.save(); x.clip();
      x.fillStyle = '#5a2f14'; x.beginPath(); x.arc(2, -2, 12.5, 0, 7); x.fill(); x.fillStyle = '#a2602a'; x.beginPath(); x.arc(2, 2, 8, 0, 7); x.fill(); x.fillStyle = '#120a08'; x.beginPath(); x.arc(2, -2, 6, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(6, -7, 3.8, 0, 7); x.arc(-2, 3, 1.8, 0, 7); x.fill(); x.restore();
      x.strokeStyle = '#24121c'; x.lineCap = 'round'; x.lineWidth = 5.5; x.beginPath(); x.moveTo(-21, 3); x.quadraticCurveTo(-4, -20, 25, -7); x.lineTo(33, -14); x.stroke();
      x.lineWidth = 2.6; for (const [a, b, d, e] of [[14, -13, 20, -22], [5, -15, 8, -24], [20, -10, 28, -18]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(d, e); x.stroke(); }
      x.lineWidth = 1.6; x.beginPath(); x.moveTo(-18, 6); x.quadraticCurveTo(8, 15, 24, -4); x.stroke();
    }
    x.strokeStyle = '#2a1620'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(-20, -27); x.quadraticCurveTo(4, -41, 30, -28); x.stroke(); x.restore();
  }
  x.strokeStyle = 'rgba(130,66,44,.75)'; x.lineWidth = 2.4; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - 8, 301); x.quadraticCurveTo(cx, 307, cx + 8, 301); x.stroke();
  // smiling lips
  x.fillStyle = '#c4163f'; x.beginPath(); x.moveTo(cx - 29, 325); x.quadraticCurveTo(cx - 12, 319, cx - 5, 320); x.quadraticCurveTo(cx, 323, cx + 5, 320); x.quadraticCurveTo(cx + 12, 319, cx + 29, 325); x.quadraticCurveTo(cx, 351, cx - 29, 325); x.fill();
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx - 21, 326); x.quadraticCurveTo(cx, 330, cx + 21, 326); x.quadraticCurveTo(cx, 339, cx - 21, 326); x.fill();
  x.strokeStyle = 'rgba(255,170,180,.8)'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx - 8, 342); x.quadraticCurveTo(cx, 344, cx + 8, 342); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let faces;

export function dancer(plane, stencil) {
  faces ||= [face(false), face(true)];
  const clip = { clippingPlanes: [plane], ...stencil }, mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...clip, ...o });
  const skin = mat(SKIN, { emissive: SKIN, emissiveIntensity: 0.12 }), dress = mat(DRESS, { roughness: 0.42, side: THREE.DoubleSide }), gold = mat(GOLD, { roughness: 0.25, metalness: 0.35 }), hair = mat(HAIR, { roughness: 0.32 }), shoe = mat('#b0114e', { roughness: 0.25 }), petal = mat('#fff4f7'), faceMat = mat('#ffffff', { map: faces[0], emissive: '#ffffff', emissiveMap: faces[0], emissiveIntensity: 0.12 });
  const root = new THREE.Group(), J = {};
  const joint = (n, parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return (J[n] = g); };
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.renderOrder = 5; parent.add(o); return o; };
  const ball = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
  const lathe = (pts, seg = 28) => new THREE.LatheGeometry(new THREE.SplineCurve([...pts].sort((a, b) => a[1] - b[1]).map(([r, y]) => new THREE.Vector2(r, y))).getPoints(26), seg);
  const limb = pts => lathe(pts, 14);              // hangs down from its joint

  const hips = joint('hips', root, 0, 2.42, 0);
  const spine = joint('spine', hips, 0, 0.3, 0);
  add(hips, lathe([[0.02, -0.28], [0.3, -0.2], [0.4, 0], [0.36, 0.17], [0.27, 0.36], [0.255, 0.46]]), dress).scale.z = 0.78;
  add(spine, lathe([[0.27, -0.06], [0.255, 0.12], [0.3, 0.36], [0.35, 0.56], [0.33, 0.7]]), dress).scale.z = 0.76;
  add(spine, lathe([[0.325, 0.66], [0.335, 0.76], [0.29, 0.87], [0.15, 0.95], [0.098, 1.02], [0.095, 1.2]]), skin).scale.z = 0.76;
  add(spine, new THREE.TorusGeometry(0.262, 0.032, 10, 36), gold, 0, 0.06, 0).rotation.x = Math.PI / 2; spine.children.at(-1).scale.y = 0.8;
  for (const s of [-1, 1]) { const st = add(spine, new THREE.TorusGeometry(0.17, 0.022, 8, 20, Math.PI), dress, s * 0.2, 0.71, 0); st.rotation.y = Math.PI / 2; st.scale.set(1.35, 1.05, 1); }

  const neck = joint('neck', spine, 0, 1.12, 0.01), head = joint('head', neck, 0, 0.42, 0.02);
  // the head: a ball that narrows to a soft chin
  const shape = (geo, f) => { const q = geo.attributes.position, v = V(0, 0, 0); for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); f(v); q.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); return geo; };
  const chin = v => { const d = Math.max(0, -v.y - 0.02) / 0.38, k = 1 - 0.34 * d * d; v.x *= 0.92 * k; v.z *= 0.95 * (1 - 0.2 * d * d); v.y *= v.y < 0 ? 1.12 : 1.02; };
  add(head, shape(ball(0.38, 48, 36), chin), faceMat);
  const nose = add(head, ball(0.03, 14, 10), skin, 0, -0.075, 0.352); nose.scale.set(0.8, 1.15, 0.75);
  // hair grows from a line that starts at a centre parting and curves down past the temples
  add(head, shape(ball(0.38, 108, 78), v => {
    const n = v.clone().normalize(), line = 0.7 - 1.05 * Math.pow(Math.abs(n.x), 1.5) + 0.05 * Math.exp(-n.x * n.x * 90), front = smooth((n.z + 0.12) / 0.2), in_ = front * smooth((line - n.y) / 0.09), low = smooth((-n.y - 0.25) / 0.3) * front;
    chin(v); v.multiplyScalar(1 + (1 - in_) * (0.13 + 0.05 * Math.max(0, n.y) + 0.05 * Math.max(0, -n.z)) - in_ * 0.08 - low * 0.05 - (1 - in_) * 0.05 * Math.exp(-n.x * n.x * 260) * smooth((n.y - 0.3) * 4));
  }), hair);
  // a strand that follows a line of points, thinner towards its end
  const strand = (pts, r0, flat = 1) => { const c = new THREE.CatmullRomCurve3(pts.map(q => V(...q))), N = 26, M = 10, fr = c.computeFrenetFrames(N), P2 = [], I2 = []; for (let i = 0; i <= N; i++) { const u = i / N, o = c.getPoint(u), r = r0 * Math.pow(Math.sin(Math.PI * (0.18 + 0.8 * u)), 0.7) * (1 - 0.35 * u); for (let k = 0; k < M; k++) { const a = k / M * Math.PI * 2, v = o.clone().addScaledVector(fr.normals[i], Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r * flat); P2.push(v.x, v.y, v.z); if (i < N) { const A2 = i * M + k, B2 = i * M + (k + 1) % M; I2.push(A2, B2, A2 + M, B2, B2 + M, A2 + M); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); g.setIndex(I2); g.computeVertexNormals(); return g; };
  const hair2 = mat(HAIR, { roughness: 0.32, side: THREE.DoubleSide });
  for (const s of [-1, 1]) add(head, strand([[s * 0.31, 0.12, 0.17], [s * 0.375, -0.06, 0.17], [s * 0.345, -0.24, 0.15], [s * 0.4, -0.42, 0.13], [s * 0.36, -0.6, 0.14]], 0.05), hair2);
  // a long plait down the back that lags behind her, tied with gold
  let h = head, y0 = -0.16, z0 = -0.36; const tail = [];
  for (let i = 0; i < 9; i++) { const g = new THREE.Group(), r = 0.155 - i * 0.0085; g.position.set(0, y0, z0); h.add(g); for (const s of [-1, 1]) { const b = add(g, ball(r, 14, 10), hair, s * r * 0.38, -0.08, 0); b.scale.set(0.72, 0.98, 0.72); b.rotation.z = s * 0.6; } tail.push(g); h = g; y0 = -0.165; z0 = 0; }
  add(h, new THREE.TorusGeometry(0.06, 0.026, 8, 18), gold, 0, -0.18, 0).rotation.x = Math.PI / 2; add(h, ball(0.085, 14, 10), hair, 0, -0.28, 0).scale.set(0.75, 1.5, 0.75);
  // jasmine where the plait begins, and one bloom by the ear
  for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2, b = add(tail[0], ball(0.05, 10, 8), petal, Math.cos(a) * 0.17, 0.03 + Math.sin(a * 2) * 0.015, Math.sin(a) * 0.14); b.scale.y = 0.75; }
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, b = add(head, ball(0.055, 10, 8), petal, 0.36 + Math.cos(a) * 0.03, 0.13 + Math.sin(a) * 0.068, 0.12 - Math.cos(a) * 0.058); b.scale.x = 0.6; } add(head, ball(0.036, 10, 8), gold, 0.395, 0.13, 0.13);

  for (const [k, s] of [['L', 1], ['R', -1]]) {
    add(head, ball(0.042, 12, 10), gold, s * 0.318, -0.17, 0.06); add(head, new THREE.TorusGeometry(0.06, 0.013, 8, 18), gold, s * 0.325, -0.26, 0.06);
    const sh = joint('arm' + k, spine, s * 0.33, 0.78, 0); add(sh, ball(0.092), skin); add(sh, limb([[0.09, 0.02], [0.092, -0.12], [0.075, -0.42], [0.068, -0.68]]), skin);
    const el = joint('fore' + k, sh, 0, -0.68, 0); add(el, ball(0.0685), skin); add(el, limb([[0.068, 0], [0.07, -0.12], [0.052, -0.42], [0.043, -0.6]]), skin);
    add(el, new THREE.TorusGeometry(0.056, 0.016, 8, 18), gold, 0, -0.53, 0).rotation.x = Math.PI / 2;
    const ha = joint('hand' + k, el, 0, -0.6, 0); add(ha, ball(0.07, 14, 10), skin, 0, -0.07, 0).scale.set(0.62, 1.15, 1);
    for (let i = 0; i < 4; i++) { const f = add(ha, new THREE.CapsuleGeometry(0.016, 0.1, 4, 8), skin, 0, -0.18, -0.045 + i * 0.03); f.rotation.x = -0.16 + i * 0.1; } const th = add(ha, new THREE.CapsuleGeometry(0.017, 0.07, 4, 8), skin, 0, -0.08, 0.085); th.rotation.x = -0.7;
    const th2 = joint('leg' + k, hips, s * 0.17, -0.1, 0); add(th2, limb([[0.17, 0.06], [0.185, -0.15], [0.15, -0.6], [0.108, -1.02]]), skin);
    const kn = joint('shin' + k, th2, 0, -1.02, 0); add(kn, ball(0.107), skin); add(kn, limb([[0.106, 0], [0.122, -0.24], [0.09, -0.62], [0.052, -1.0]]), skin);
    const ft = joint('foot' + k, kn, 0, -1.02, 0); add(ft, ball(0.056), skin); const sole = add(ft, ball(0.1, 16, 12), shoe, 0, -0.13, 0.17); sole.scale.set(0.82, 0.62, 2.05); sole.rotation.x = 0.42; add(ft, ball(0.075), shoe, 0, -0.03, -0.02).scale.set(1, 1.1, 1.05); add(ft, new THREE.CylinderGeometry(0.022, 0.014, 0.24, 8), shoe, 0, -0.17, -0.055);
  }

  // the skirt is a sheet of points moved every frame, so it can swing, flare and lift
  const A = 44, B = 11, sk = new THREE.BufferGeometry(), pos = new Float32Array(A * (B + 1) * 3), idx = [];
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A; idx.push(a, a + A, b, b, a + A, b + A); }
  sk.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sk.setIndex(idx); const skirt = add(hips, sk, dress, 0, 0.33, 0); skirt.frustumCulled = false;
  const hemGeo = new THREE.BufferGeometry(), hemPos = new Float32Array(A * 2 * 3), hi = []; for (let i = 0; i < A; i++) { const b = (i + 1) % A; hi.push(i, i + A, b, b, i + A, b + A); } hemGeo.setAttribute('position', new THREE.BufferAttribute(hemPos, 3)); hemGeo.setIndex(hi); const hem = add(hips, hemGeo, mat(GOLD, { side: THREE.DoubleSide, roughness: 0.35 }), 0, 0.33, 0); hem.frustumCulled = false;
  function flow(t, swayX, swayZ, flare, lift, knees) {
    for (let j = 0; j <= B; j++) { const v = j / B, len = 1.76 * v; for (let i = 0; i < A; i++) {
      const a = i / A * Math.PI * 2, fold = Math.sin(a * 8 + Math.sin(t * 1.7 + v * 2) * 0.5) * 0.055 * v + Math.sin(a * 3 - t * 2.2) * 0.04 * v;
      const r = 0.27 + (0.33 * Math.sqrt(v) + 0.24 * v) * (1 + flare) + fold * (1 + flare) + (Math.sin(a) > 0 ? knees[Math.cos(a) > 0 ? 0 : 1] * Math.pow(Math.sin(a), 1.5) * Math.sin(Math.min(1, v * 1.25) * Math.PI / 2) : 0), drop = len * (1 - 0.34 * Math.min(1, flare) * v) - lift * v * v, k = (j * A + i) * 3;
      pos[k] = Math.cos(a) * r + swayX * v * v; pos[k + 1] = -drop; pos[k + 2] = Math.sin(a) * r * (0.8 + 0.2 * v) + swayZ * v * v;
    } }
    sk.attributes.position.needsUpdate = true; sk.computeVertexNormals();
    for (let i = 0; i < A; i++) for (let n = 0; n < 3; n++) { const a = pos[(B * A + i) * 3 + n], b = pos[((B - 1) * A + i) * 3 + n], out = n === 1 ? 0 : a * 0.012; hemPos[i * 3 + n] = a + out - (a - b) * 0.5; hemPos[(i + A) * 3 + n] = a + out + (a - b) * 0.06; }
    hemGeo.attributes.position.needsUpdate = true; hemGeo.computeVertexNormals();
  }

  // Poses are lists of joint angles; what she does is a blend of them.
  const S = Math.sin, C = Math.cos;
  const idle = t => { const w = S(t * 1.6), wave = smooth(S(t * 0.55) * 4 - 2.4); return {
    hips: [0, 0.06 * w, 0.07 * w], spine: [0.02, -0.05 * w, -0.1 * w], neck: [0, 0.12 * S(t * 0.7), 0.06 * w], hy: -0.02 * Math.abs(w), hx: 0.07 * w,
    armL: [0.05, 0, 0.32 + wave * 2.1], foreL: [-0.25, 0, wave * (0.45 + 0.4 * S(t * 9))], armR: [-0.1, 0, -0.62], foreR: [-0.25, 0, -1.5 * (1 - wave * 0.2)], legL: [0.02, 0, -0.02 - 0.05 * w], legR: [-0.12, -0.15, -0.07 - 0.05 * w], shinL: [0.04, 0, 0], shinR: [0.22, 0, 0], sway: [0.12 * w, 0], flare: 0.05, lift: 0 }; };
  const dance = t => { const b = t * 5.2, w = S(b), w2 = S(b / 2), u = S(b / 4); return {
    hips: [0, 0.32 * w2, 0.15 * w], spine: [0.03, -0.26 * w2, -0.2 * w], neck: [-0.05, 0.25 * w2, 0.12 * w], hy: -0.07 * Math.abs(w), hx: 0.15 * w,
    armL: [-0.25 * u, 0, 1.75 + 0.85 * u], foreL: [-0.2, 0, 0.75 + 0.35 * w2], armR: [0.25 * u, 0, -1.75 + 0.85 * u], foreR: [-0.2, 0, -0.75 + 0.35 * w2],
    legL: [-0.2 * Math.max(0, w), 0, 0.05 - 0.12 * w], legR: [-0.2 * Math.max(0, -w), 0, -0.05 - 0.12 * w], shinL: [0.12 + 0.55 * Math.max(0, w), 0, 0], shinR: [0.12 + 0.55 * Math.max(0, -w), 0, 0], sway: [-0.26 * S(b - 0.8), 0.12 * C(b / 2)], flare: 0.28 + 0.12 * w2, lift: 0.05 }; };
  const leap = () => ({ hips: [0.12, 0, 0], spine: [-0.18, 0, 0], neck: [-0.1, 0, 0], hy: 0, hx: 0, armL: [-0.3, 0, 2.2], foreL: [0, 0, 0.35], armR: [-0.3, 0, -2.2], foreR: [0, 0, -0.35], legL: [-0.85, 0, 0.1], legR: [0.65, 0, -0.1], shinL: [0.35, 0, 0], shinR: [0.95, 0, 0], sway: [0, -0.15], flare: 0.75, lift: 0.28 });
  const crouch = () => ({ hips: [0.2, 0, 0], spine: [0.25, 0, 0], neck: [-0.35, 0, 0], hy: -0.27, hx: 0, armL: [0.8, 0, 0.35], foreL: [-0.3, 0, 0], armR: [0.8, 0, -0.35], foreR: [-0.3, 0, 0], legL: [-0.72, 0, 0.06], legR: [-0.72, 0, -0.06], shinL: [1.02, 0, 0], shinR: [1.02, 0, 0], sway: [0, 0], flare: 0.25, lift: 0 });
  const carried = t => ({ hips: [0.05, 0, 0.08 * S(t * 3)], spine: [-0.05, 0, -0.08 * S(t * 3)], neck: [0, 0.15 * S(t * 1.3), 0.06], hy: 0, hx: 0, armL: [0, 0, 2.15 + 0.35 * S(t * 7)], foreL: [0, 0, 0.35 + 0.35 * S(t * 7 + 0.6)], armR: [-0.15, 0, -0.75], foreR: [-0.3, 0, -1.35], legL: [-0.2 + 0.4 * S(t * 4), 0, 0.03], legR: [-0.2 - 0.4 * S(t * 4), 0, -0.03], shinL: [0.45 + 0.3 * S(t * 4 - 1), 0, 0], shinR: [0.45 - 0.3 * S(t * 4 - 1), 0, 0], sway: [0.12 * S(t * 3 - 0.8), 0.05], flare: 0.12, lift: 0 });
  const blend = list => { const o = {}; for (const k in list[0][1]) { const a = list[0][1][k]; o[k] = Array.isArray(a) ? a.map((_, i) => list.reduce((s, [w, p]) => s + w * p[k][i], 0)) : list.reduce((s, [w, p]) => s + w * p[k], 0); } return o; };
  const names = ['hips', 'spine', 'neck', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'legR', 'shinL', 'shinR'];

  // m: {t, air 0-1, low 0-1 (gathering for a jump), out 0-1 (on the desk), held, swing, up: how far to look up}
  root.act = m => {
    const { t } = m; let P;
    if (m.held) P = carried(t);
    else { const a = smooth(m.air * 1.4), l = (1 - a) * m.low, r = 1 - a - l; P = blend([[r * (1 - m.out), idle(t)], [r * m.out, dance(t)], [a, leap()], [l, crouch()]]); }
    for (const n of names) J[n].rotation.set(...P[n]);
    hips.position.set(P.hx, 2.42 + P.hy, 0);
    for (const k of ['L', 'R']) J['foot' + k].rotation.x = m.held || m.air > 0.3 ? 0.55 : -(P['leg' + k][0] + P['shin' + k][0] + P.hips[0]) * 0.9;
    neck.rotation.x -= Math.min(0.5, (m.up || 0) * 0.8); spine.rotation.x -= Math.min(0.16, (m.up || 0) * 0.25);
    const turn = m.swing || 0; tail.forEach((g, i) => { g.rotation.set(i ? -0.02 + m.air * 0.1 : 0.16 - neck.rotation.x * 0.7 - spine.rotation.x * 0.5, 0, -P.sway[0] * (0.2 + i * 0.09) - turn * 0.12 + 0.025 * S(t * 2 - i * 0.6)); });
    faceMat.map = faces[(t % 3.7) < 0.13 || (t % 9.1) < 0.12 ? 1 : 0];
    flow(t, P.sway[0] - turn * 0.5, P.sway[1], P.flare + (m.whirl || 0) * 0.8, P.lift + (m.whirl || 0) * 0.35, ['L', 'R'].map(k => Math.max(0, -P['leg' + k][0] - P.hips[0] - 0.15) * 0.75));
  };
  const outer = new THREE.Group(); root.scale.setScalar(TALL / 4.7); outer.add(root); outer.act = root.act;
  root.act({ t: 0, air: 0, low: 0, out: 0 });
  return outer;
}
