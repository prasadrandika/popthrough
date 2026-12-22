// Finds the laptop screen in a camera frame and works out where it is in 3D.
// Screen frame: x right, y up, z out of the glass towards the viewer. The stage is 16 x 9 units.
export const W = 16, H = 9, LOOP = 14, TICKS = 64;
export const MARK = 2.7, INSET = 0.45;            // marker size and gap to the stage edge

const cx = W / 2 - INSET - MARK / 2, cy = H / 2 - INSET - MARK / 2;
export const CENTERS = [[-cx, cy], [cx, cy], [cx, -cy], [-cx, -cy]];
// The laptop's clock is a row of dots along the top: white, black, then six that count in Gray code, so only one
// dot ever changes at a time and a half-changed picture is never far wrong. The big corner marks stay still.
export const DOT = 0.42, DOTS = Array.from({ length: 8 }, (_, i) => [(i - 3.5) * 0.72, H / 2 - 0.42]);
export const gray = k => k ^ (k >> 1);
const ungray = g => { let k = 0; for (; g; g >>= 1) k ^= g; return k; };
const h2 = MARK / 2;
// corner order matches js-aruco2: top-left, then clockwise
const cornersOf = i => [[-h2, h2], [h2, h2], [h2, -h2], [-h2, -h2]].map(([x, y]) => [CENTERS[i][0] + x, CENTERS[i][1] + y]);

function solve(A, b) {                             // Gaussian elimination
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    if (Math.abs(A[p][i]) < 1e-12) return null;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i];
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
    x[i] = s / A[i][i];
  }
  return x;
}
function leastSquares(rows, rhs, damp = 0) {
  const n = rows[0].length, A = Array.from({ length: n }, () => Array(n).fill(0)), b = Array(n).fill(0);
  rows.forEach((r, k) => { for (let i = 0; i < n; i++) { b[i] += r[i] * rhs[k]; for (let j = 0; j < n; j++) A[i][j] += r[i] * r[j]; } });
  for (let i = 0; i < n; i++) A[i][i] *= 1 + damp;
  return solve(A, b);
}

// Moves a rough corner to its exact sub-pixel place using the brightness gradients around it.
function subPix(g, w, h, p, r) {
  let [x, y] = p;
  for (let it = 0; it < 6; it++) {
    let a = 0, b = 0, c = 0, d = 0, e = 0;
    const X = Math.round(x), Y = Math.round(y);
    if (X < r + 2 || Y < r + 2 || X > w - r - 3 || Y > h - r - 3) return p;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const o = (Y + j) * w + X + i, gx = g[o + 1] - g[o - 1], gy = g[o + w] - g[o - w];
      const px = X + i, py = Y + j, wt = Math.exp(-(i * i + j * j) / (r * r));
      const xx = gx * gx * wt, xy = gx * gy * wt, yy = gy * gy * wt;
      a += xx; b += xy; c += yy; d += xx * px + xy * py; e += xy * px + yy * py;
    }
    const det = a * c - b * b;
    if (det < 1e-3 * (a + c) * (a + c) * 0.05) return p;
    const nx = (c * d - b * e) / det, ny = (a * e - b * d) / det;
    if (Math.hypot(nx - p[0], ny - p[1]) > r) return p;
    const step = Math.hypot(nx - x, ny - y); x = nx; y = ny;
    if (step < 0.02) break;
  }
  return [x, y];
}

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(...a);
function rodrigues([x, y, z]) {
  const t = Math.hypot(x, y, z); if (t < 1e-12) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const c = Math.cos(t), s = Math.sin(t), k = 1 - c; x /= t; y /= t; z /= t;
  return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
}
const mul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));

export function project(pose, [X, Y, Z = 0]) {
  const { R, t, f, w, h } = pose, c = R.map((r, i) => r[0] * X + r[1] * Y + r[2] * Z + t[i]);
  return [f * c[0] / c[2] + w / 2, f * c[1] / c[2] + h / 2];
}

function homography(obj, img, w, h) {
  const rows = [], rhs = [];
  obj.forEach(([X, Y], i) => {
    const u = (img[i][0] - w / 2) / w, v = (img[i][1] - h / 2) / w; X /= 8; Y /= 8;
    rows.push([X, Y, 1, 0, 0, 0, -u * X, -u * Y]); rhs.push(u);
    rows.push([0, 0, 0, X, Y, 1, -v * X, -v * Y]); rhs.push(v);
  });
  const m = leastSquares(rows, rhs); if (!m) return null;
  // back to screen units and centred pixels
  return [[m[0] / 8 * w, m[1] / 8 * w, m[2] * w], [m[3] / 8 * w, m[4] / 8 * w, m[5] * w], [m[6] / 8, m[7] / 8, 1]];
}

function poseFrom(Hm, f) {
  let a = [Hm[0][0] / f, Hm[1][0] / f, Hm[2][0]], b = [Hm[0][1] / f, Hm[1][1] / f, Hm[2][1]], t = [Hm[0][2] / f, Hm[1][2] / f, Hm[2][2]];
  const s = 2 / (len(a) + len(b)); a = a.map(v => v * s); b = b.map(v => v * s); t = t.map(v => v * s);
  const c = cross(a, b), lc = len(c), r3 = c.map(v => v / lc);
  a = a.map(v => v / len(a)); const r2 = cross(r3, a);
  return { R: [0, 1, 2].map(i => [a[i], r2[i], r3[i]]), t };
}

function refine(p, obj, img) {
  let err = 1e9, best = p;
  const residual = q => { const r = []; obj.forEach((o, i) => { const [u, v] = project(q, o); r.push(img[i][0] - u, img[i][1] - v); }); return r; };
  const move = (q, d) => ({ ...q, R: mul(rodrigues(d), q.R), t: q.t.map((v, i) => v + d[i + 3]) });
  let damp = 1e-3, r0 = residual(p); err = r0.reduce((s, v) => s + v * v, 0);
  for (let it = 0; it < 10; it++) {
    const J = r0.map(() => []);
    for (let k = 0; k < 6; k++) { const d = [0, 0, 0, 0, 0, 0], e = k < 3 ? 1e-4 : 1e-3; d[k] = e; const r = residual(move(best, d)); r.forEach((v, i) => J[i].push((r0[i] - v) / e)); }
    const d = leastSquares(J, r0, damp); if (!d) break;
    const q = move(best, d), r1 = residual(q), e1 = r1.reduce((s, v) => s + v * v, 0);
    if (e1 < err) { const gain = err - e1; best = q; r0 = r1; err = e1; damp /= 5; if (gain < 1e-6 * err) break; } else { damp *= 8; if (damp > 1e4) break; }
  }
  best.rms = Math.sqrt(err / obj.length); return best;
}

// How far did the phone turn between two pictures? Answered from tiny copies of the whole picture, so motion blur
// that wipes out every mark hardly matters. The brightness may change as well (cameras adjust slowly): a, b absorb that.
class Turn {
  constructor() { this.prev = null; this.w = [0, 0, 0]; }
  static shrink({ d, w, h }) { const W = w >> 1, H = h >> 1, o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 2 * y * w + 2 * x; o[y * W + x] = (d[i] + d[i + 1] + d[i + w] + d[i + w + 1]) / 4; } return { d: o, w: W, h: H }; }
  next(img, fRatio) {                              // img: small RGBA picture. Returns {R, px, good} from the previous one to this one
    const { width: w, height: h, data } = img, g = new Float32Array(w * h), b = new Float32Array(w * h);
    for (let i = 0; i < g.length; i++) g[i] = 0.3 * data[4 * i] + 0.59 * data[4 * i + 1] + 0.11 * data[4 * i + 2];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; b[i] = (4 * g[i] + 2 * (g[i - 1] + g[i + 1] + g[i - w] + g[i + w]) + g[i - w - 1] + g[i - w + 1] + g[i + w - 1] + g[i + w + 1]) / 16; }
    for (let x = 0; x < w; x++) { b[x] = b[w + x]; b[(h - 1) * w + x] = b[(h - 2) * w + x]; } for (let y = 0; y < h; y++) { b[y * w] = b[y * w + 1]; b[y * w + w - 1] = b[y * w + w - 2]; }
    const cur = [{ d: b, w, h }]; cur.push(Turn.shrink(cur[0])); cur.push(Turn.shrink(cur[1]));
    const prev = this.prev; this.prev = cur; if (!prev || prev[0].w !== w || prev[0].h !== h) return null;
    // start from the better of: no movement, the same movement as last time, or the best plain shift
    const f0 = fRatio * Math.max(w, h), c = cur[2], p = prev[2], fc = f0 / 4; let best = null;
    const score = W => { const q = this.fit(p, c, fc, W, 0); return q ? q.good : -1; };
    const tryW = W => { const v = score(W); if (!best || v > best.v) best = { v, W }; };
    tryW([0, 0, 0]); tryW(this.w);
    const sx = Math.ceil(c.w * 0.34), sy = Math.ceil(c.h * 0.16); for (let y = -sy; y <= sy; y++) for (let x = -sx; x <= sx; x++) tryW([-y / fc, x / fc, 0]);
    let W = best.W, q = null;
    for (const [l, n] of [[2, 6], [1, 5], [0, 4]]) { q = this.fit(prev[l], cur[l], f0 / 2 ** l, W, n); if (!q) return null; W = q.W; }
    this.w = W; return { R: rodrigues(W), px: Math.hypot(W[0], W[1]) * fRatio, good: q.good };
  }
  fit(p, c, f, W, steps) {
    let last = null; const st = p.w > 40 ? 2 : 1;
    for (let it = 0; it <= steps; it++) {
      const R = rodrigues(W), A = Array.from({ length: 5 }, () => [0, 0, 0, 0, 0]), B = [0, 0, 0, 0, 0]; let n = 0, sp = 0, sc = 0, spp = 0, scc = 0, spc = 0;
      for (let y = 1; y < p.h - 1; y += st) for (let x = 1; x < p.w - 1; x += st) {
        const X = (x + 0.5 - p.w / 2) / f, Y = (y + 0.5 - p.h / 2) / f, z = R[2][0] * X + R[2][1] * Y + R[2][2], X2 = (R[0][0] * X + R[0][1] * Y + R[0][2]) / z, Y2 = (R[1][0] * X + R[1][1] * Y + R[1][2]) / z;
        const u = X2 * f + c.w / 2 - 0.5, v = Y2 * f + c.h / 2 - 0.5, i = Math.floor(u), j = Math.floor(v); if (i < 1 || j < 1 || i > c.w - 3 || j > c.h - 3) continue;
        const a = u - i, b = v - j, o = j * c.w + i, d = c.d, at = k => (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + c.w] * (1 - a) + d[k + c.w + 1] * a) * b, I = at(o), P = p.d[y * p.w + x];
        n++; sp += P; sc += I; spp += P * P; scc += I * I; spc += P * I;
        if (it < steps) {
          const gx = (at(o + 1) - at(o - 1)) / 2 * f, gy = (at(o + c.w) - at(o - c.w)) / 2 * f;
          const J = [-X2 * Y2 * gx - (1 + Y2 * Y2) * gy, (1 + X2 * X2) * gx + X2 * Y2 * gy, -Y2 * gx + X2 * gy, -P, -1];
          for (let k = 0; k < 5; k++) { B[k] -= J[k] * I; for (let m = 0; m < 5; m++) A[k][m] += J[k] * J[m]; }
        }
      }
      if (n < p.w * p.h / st / st * 0.25) return last;
      last = { W, good: (n * spc - sp * sc) / Math.sqrt(Math.max(1e-6, (n * spp - sp * sp) * (n * scc - sc * sc))) };
      if (it === steps) break;
      for (let k = 0; k < 3; k++) A[k][k] *= 1.001; const s = solve(A, B); if (!s) break;
      const D = mul(rodrigues(s.slice(0, 3)), R);   // back to one rotation vector
      const tr = Math.acos(Math.max(-1, Math.min(1, (D[0][0] + D[1][1] + D[2][2] - 1) / 2))), m = tr < 1e-6 ? 0.5 : tr / 2 / Math.sin(tr); W = [m * (D[2][1] - D[1][2]), m * (D[0][2] - D[2][0]), m * (D[1][0] - D[0][1])];
    }
    return last;
  }
}

// Four big-celled marks of our own. Fine patterns wash out when a bright screen is filmed by a moving phone in the
// dark, so these have only 4 x 4 cells; any two differ in at least 6 of the 16, whichever way up they are.
export const CODES = [0b1000101010001100, 0b1111111011000100, 0b1111110110011000, 0b1001001100110000];
function ownMarks() {
  AR.DICTIONARIES.LEAP = { nBits: 16, tau: 3, codeList: CODES };
  const det = new AR.Detector({ dictionaryName: 'LEAP' });
  det.dictionary.find = bits => {
    const v = bits.flat().reduce((k, b) => k * 2 + b, 0); let best = 3, id = -1;
    CODES.forEach((c, i) => { let d = 0; for (let x = c ^ v; x; x &= x - 1) d++; if (d < best) { best = d; id = i; } });
    return id < 0 ? undefined : { id, distance: best };
  };
  return det;
}

export class Tracker {
  constructor() { this.det = ownMarks(); this.fs = []; this.fRatio = 0.78; this.last = null; this.turn = new Turn(); this.coast = 0; }
  // The library's own search uses a 5-pixel neighbourhood, which blur defeats; a 15-pixel one does not mind it.
  marks(image) {
    const d = this.det; CV.grayscale(image, d.grey); CV.adaptiveThreshold(d.grey, d.thres, 7, 15);
    d.contours = CV.findContours(d.thres, d.binary);
    d.candidates = d.notTooNear(d.clockwiseCorners(d.findCandidates(d.contours, Math.max(8, image.width * 0.02), 0.06, 8)), 8);
    return d.findMarkers(d.grey, d.candidates, 49).sort((a, b) => a.hammingDistance - b.hammingDistance);
  }
  // image: {width, height, data(rgba)} -> {pose, tick, markers} or null
  // When only a cut-out was searched, part = {x, y, w, h}: its offset, and the size of the whole picture.
  find(image, part = { x: 0, y: 0, w: image.width, h: image.height }, tiny = null) {
    const m = tiny && this.turn.next(tiny, this.fRatio); this.px = m ? m.px * Math.max(part.w, part.h) : 0; this.sure = !!m && m.good > 0.75;
    if (this.last && this.sure) this.last = { ...this.last, R: mul(m.R, this.last.R), t: m.R.map(r => r[0] * this.last.t[0] + r[1] * this.last.t[1] + r[2] * this.last.t[2]) };
    const { w, h } = part, L = Math.max(w, h), iw = image.width, ih = image.height;
    const ms = this.marks(image), f = () => this.fRatio * L, g = this.det.grey.data;
    const obj = [], img = [], seen = {};
    const radius = side => Math.max(2, Math.min(5, Math.round(side / 16)));
    for (const m of ms) {
      if (seen[m.id]) continue; seen[m.id] = 1;
      const r = radius(Math.hypot(m.corners[0].x - m.corners[1].x, m.corners[0].y - m.corners[1].y));
      m.corners.forEach((c, k) => { obj.push(cornersOf(m.id)[k]); const [u, v] = subPix(g, iw, ih, [c.x, c.y], r); img.push([u + part.x, v + part.y]); });
    }
    let p = null;
    if (obj.length) {
      const Hm = homography(obj, img, w, h); if (!Hm) return this.lost();
      if (obj.length >= 12) this.learnFocal(Hm, L);
      p = refine({ ...poseFrom(Hm, f()), f: f(), w, h }, obj, img);
      if (!(p.t[2] > 0) || p.rms > L * 0.012) p = null;
    }
    // Marks too blurred or dark to read still have corners: look for them where they ought to be.
    const guess = p || (this.last && this.last.w === w ? { ...this.last, f: f() } : null);
    if (!guess) return this.lost();
    const had = obj.length;
    for (let i = 0; i < 4; i++) if (!seen[i]) {
      const r = p ? 4 : 6; let got = 0;
      for (const q0 of cornersOf(i)) {                // each corner counts by itself: half a mark at the picture's edge still helps
        const [u, v] = project(guess, q0);
        const x = u - part.x, y = v - part.y; if (x < r + 3 || y < r + 3 || x > iw - r - 4 || y > ih - r - 4) continue;
        const c = subPix(g, iw, ih, [x, y], r); if (c[0] === x && c[1] === y) continue;
        // a real mark corner is dark on one side and light on the other
        let lo = 255, hi = 0; for (let b = -4; b <= 4; b += 2) for (let a = -4; a <= 4; a += 2) { const q = g[(Math.round(c[1]) + b) * iw + Math.round(c[0]) + a]; if (q < lo) lo = q; if (q > hi) hi = q; }
        if (hi - lo < 28) continue; obj.push(q0); img.push([c[0] + part.x, c[1] + part.y]); got++;
      }
      if (got) seen[i] = 2;
    }
    if (obj.length < 4 || (!had && obj.length < 6)) return this.lost();
    if (obj.length > had) {
      p = refine({ ...guess }, obj, img);
      // drop corners that disagree with the rest and settle again
      const e = obj.map((q, i) => { const [u, v] = project(p, q); return Math.hypot(u - img[i][0], v - img[i][1]); }), mid = [...e].sort((a, b) => a - b)[e.length >> 1], keep = e.map(v => v < Math.max(1.2, 3 * mid));
      if (keep.filter(Boolean).length >= 6 && keep.includes(false)) p = refine(p, obj.filter((_, i) => keep[i]), img.filter((_, i) => keep[i]));
      if (!(p.t[2] > 0) || p.rms > (had ? L * 0.006 : L * 0.003)) return this.lost();
    }
    if (!this.last && Object.keys(seen).length < 2) return this.lost();   // one lone mark could be anything, a key on the keyboard even
    this.last = p; this.coast = 0;
    return { pose: p, tick: this.readClock(p, g, iw, ih, part), markers: Object.keys(seen).length };
  }
  // No mark can be read. While the phone is on the move, carry on from how far it turned; if it is still and there
  // is nothing to read, the laptop really is gone.
  lost() {
    if (!this.last) return null;
    this.coast++;
    const l = this.last, on = l.t[2] > 1 && CENTERS.filter(c => { const [u, v] = project(l, c); return u > 0 && v > 0 && u < l.w && v < l.h; }).length > 1;   // should be in the picture
    if (on && this.px < 4) this.still = (this.still || 0) + 1; else this.still = 0;
    if (!this.sure || this.coast > 150 || this.still > 8) { this.last = null; this.still = 0; return null; }
    return { pose: this.last, tick: null, markers: 0, coast: this.coast };
  }
  readClock(p, g, iw, ih, part) {
    const v = [];
    for (const [X, Y] of DOTS) {
      let s = 0, n = 0;
      for (const a of [-0.1, 0, 0.1]) for (const b of [-0.1, 0, 0.1]) { const q = project(p, [X + a, Y + b]), x = Math.round(q[0] - part.x), y = Math.round(q[1] - part.y); if (x < 0 || y < 0 || x >= iw || y >= ih) return null; s += g[y * iw + x]; n++; }
      v.push(s / n);
    }
    if (v[0] - v[1] < 25) return null;
    const mid = (v[0] + v[1]) / 2; return ungray(v.slice(2).reduce((k, x) => k * 2 + (x > mid ? 1 : 0), 0));
  }
  // A tilted view of a flat screen gives away the lens; collect those and take the median.
  learnFocal(Hm, L) {
    const [a, b, c] = Hm, k = c[0] * c[1];
    const n = Math.hypot(a[0], b[0]) * Math.hypot(a[1], b[1]);
    const e = -(a[0] * a[1] + b[0] * b[1]) / k, d = ((a[1] ** 2 + b[1] ** 2) - (a[0] ** 2 + b[0] ** 2)) / (c[0] ** 2 - c[1] ** 2);
    const take = (f2, strong) => { const r = Math.sqrt(f2) / L; if (strong && r > 0.55 && r < 1.2) { this.fs.push(r); if (this.fs.length > 150) this.fs.shift(); } };
    take(e, Math.abs(k) * L * L / n > 0.06); take(d, Math.abs(c[0] ** 2 - c[1] ** 2) * L * L / n > 0.1);
    if (this.fs.length > 25) this.fRatio += 0.1 * ([...this.fs].sort((x, y) => x - y)[this.fs.length >> 1] - this.fRatio);
  }
}

// Keeps the phone's clock in step with the laptop's using only what the camera sees.
export class Clock {
  constructor() { this.off = null; this.first = []; this.odd = 0; }
  see(tick, now, lag = 0.06) {
    if (tick === null) return;
    const step = LOOP / TICKS, wrap = v => ((v % LOOP) + LOOP * 1.5) % LOOP - LOOP / 2, off = (tick + 0.5) * step + lag - now;
    if (this.off === null) {                       // start once three readings agree
      this.first.push(off); if (this.first.length > 5) this.first.shift();
      if (this.first.filter(o => Math.abs(wrap(o - off)) < step * 1.5).length >= 3) this.off = off; return;
    }
    const d = wrap(now + this.off - lag - (tick + 0.5) * step), over = Math.abs(d) - step / 2;
    if (over <= 0) { this.odd = 0; return; }
    if (over > 0.6) { if (++this.odd > 6) { this.off = null; this.first = []; this.odd = 0; } return; }   // a misread, unless it keeps saying so
    this.off -= Math.sign(d) * over * 0.4;
  }
  time(now) { return (((now + (this.off ?? 0)) % LOOP) + LOOP) % LOOP; }
}
