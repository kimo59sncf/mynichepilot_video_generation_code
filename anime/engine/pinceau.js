// Outils de dessin partagés par le jardin et les scènes libres.
export const mix = (a, b, u) => a.map((p, i) => Math.trunc(p + (b[i] - p) * u)), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sg = (t, a, b) => { const u = clamp((t - a) / Math.max(1e-6, b - a)); return u * u * (3 - 2 * u); }, css = (c) => `rgb(${c})`;

export class Pen {
  constructor(c, w, h, cx, cy, z) { this.c = c; this.z = z; this.ox = w / 2 - cx * z; this.oy = h / 2 - cy * z; }
  p(x, y) { return [x * this.z + this.ox, y * this.z + this.oy]; }
  oval(x, y, rx, ry, col) { if (rx <= 0) return; const [a, b] = this.p(x, y), c = this.c; c.fillStyle = css(col); c.beginPath(); c.ellipse(a, b, rx * this.z, ry * this.z, 0, 0, 7); c.fill(); }
  sol(...a) { this.oval(...a); }
  ombre(...a) { this.rect(...a); }
  groupe(x, y, w, h, f) { f(); }
  circle(x, y, r, col) { this.oval(x, y, r, r, col); }
  rect(x, y, w, h, col, r = 0) { const c = this.c, z = this.z, R = Math.min(r, w / 2, h / 2) * z, [a, b] = this.p(x, y), [d, e] = this.p(x + w, y + h); c.fillStyle = css(col); c.beginPath(); c.moveTo(a + R, b); c.arcTo(d, b, d, e, R); c.arcTo(d, e, a, e, R); c.arcTo(a, e, a, b, R); c.arcTo(a, b, d, b, R); c.fill(); }
  poly(pts, col) { const c = this.c; c.fillStyle = css(col); c.beginPath(); pts.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...this.p(...q))); c.fill(); }
  limb(pts, w, col) { const c = this.c; c.strokeStyle = css(col); c.lineWidth = Math.max(.5, w * this.z); c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...this.p(...q))); c.stroke(); }
}
