// Styles de dessin interchangeables : le même épisode, avec d'autres couleurs, traits et matières.
// Palettes et principes tirés des fiches de style de doorlessai/explainer-video (licence MIT) ; le code de rendu est écrit pour ce studio.
import { Pen, clamp, css, mix } from './pinceau.js';
const H = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), P = (s) => s.split(' ').map(H), lum = (c) => (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255, WHITE = [255, 255, 255];
const near = (pal, k, e = 3) => (c) => { let r = 0, g = 0, b = 0, w = 0; for (const q of pal) { const d = 2 * (c[0] - q[0]) ** 2 + 4 * (c[1] - q[1]) ** 2 + 3 * (c[2] - q[2]) ** 2, v = 1 / (d + 60) ** e; r += q[0] * v; g += q[1] * v; b += q[2] * v; w += v; } return mix(c, [r / w, g / w, b / w], k); };
const sat = (c, k) => { const g = lum(c) * 255; return c.map((v) => Math.round(clamp(g + (v - g) * k, 0, 255))); }, vivid = (c) => { const m = Math.max(...c, 1), q = sat(c, 1.7), n = Math.max(...q, 1); return mix(q.map((v) => v * 245 / n), WHITE, m < 60 ? .55 : .12); };
const red = (c) => c[0] > 120 && c[0] > c[1] * 1.55 && c[0] > c[2] * 1.45, gold = (c) => c[0] > 150 && c[1] > 120 && c[2] < c[1] * .62;
export const STYLES = {
  tele: { nom: 'Vieille télé' },
  papier: { nom: 'Papier découpé', map: near(P('#a5af9d #5c6d45 #86aea2 #5fb7a5 #f4ac9c #d76343 #b5dae3 #272849 #dacd7e #f3af45 #f7ead6 #e9c3a2 #8a5f48'), .62), ombre: [5, 7, .3], bord: 1.6, grain: .3 },
  vif: { nom: 'Couleurs vives', map: (() => { const f = near(P('#78ebf9 #56ffe8 #f2fffa #ffd349 #ff5770 #ed278f #3d1662 #153e32 #ffbc84 #58a697 #364085 #f79a4b #2aa7c9'), .5); return (c) => sat(f(c), 1.25); })(), halo: .3 },
  bd: { nom: 'Bande dessinée', map: (c) => sat(c, 1.3), encre: [5, 5, 5], trait: 3, groupe: 5, grain: .08 },
  carnet: { nom: 'Carnet de dessin', map: (c) => mix(sat(c, 1.35), WHITE, .3), fond: (c) => mix(c, WHITE, .86), encre: [20, 20, 24], trait: 3.2, interne: 2.4, groupe: 3, bord: 1.5, grain: .06, texte: { c: [20, 20, 24], o: [176, 58, 20], s: [255, 255, 255] } },
  encre: { nom: 'Encre blanche', map: (c) => (red(c) ? mix([48, 48, 47], [255, 100, 97], .8) : mix([48, 48, 47], [250, 247, 239], .02 + .3 * lum(c) ** 1.5)), fond: () => [48, 48, 47], encre: [250, 247, 239], trait: 2.6, interne: 2.4, bord: 1.6, vit: 5, grain: .16, sansSol: true, texte: { c: [250, 247, 239], o: [255, 170, 140], s: [30, 30, 30] } },
  tableau: { nom: 'Craies sur tableau noir', map: (c) => mix([6, 8, 10], vivid(c), .2), fond: () => [6, 8, 10], propre: vivid, trait: 3, interne: 3, bord: 1.3, vit: 5, sansSol: true, texte: { c: [248, 248, 244], o: [255, 212, 84], s: [6, 8, 10] } },
  collage: { nom: 'Collage rétro', map: near(P('#ce9e54 #f8d5b5 #8c4845 #8a6f42 #60493b #c8acdd #f0703c #fcf4e6 #2b2422 #6fae9f #d9b9a0'), .82), ombre: [6, 8, .34], bord: 3.2, grain: .42 },
  theatre: { nom: 'Petit théâtre', map: near(P('#faf0e7 #646043 #5daa2a #538b34 #c31136 #bc682a #3b51b7 #393536 #a48a63 #d9b98a #7d5a3e #e8cfae'), .6), encre: [40, 34, 34], trait: 2.2, groupe: 4.5, vignette: .62, grain: .14 },
  journal: { nom: 'Journal imprimé', map: (c) => (gold(c) ? mix(c, [255, 219, 38], .8) : red(c) ? mix(c, [196, 62, 46], .5) : mix(mix([19, 19, 19], [255, 253, 247], lum(c) ** .85), [143, 180, 180], .16)), points: .5, contour: [255, 253, 247], groupe: 6, ombre: [7, 9, .3], ombreGroupe: true, grain: .12, texte: { c: [19, 19, 19], o: [19, 19, 19], s: null, boite: [255, 219, 38] } },
  enquete: { nom: 'Enquête en noir', sombre: true, map: (c) => (red(c) ? mix(c, [214, 58, 48], .7) : mix([12, 14, 20], [226, 230, 238], .06 + .8 * lum(c) ** 1.25)), vignette: .75, halo: .1, grain: .34 },
  parchemin: { nom: 'Parchemin', map: (c) => mix(mix([62, 38, 22], [240, 220, 178], lum(c) ** .8), c, .22), encre: [74, 46, 28], trait: 1.8, groupe: 3, bord: 1.2, vignette: .4, grain: .4 },
  plan: { nom: 'Plan bleu', map: (c) => mix([24, 62, 122], [206, 226, 250], .06 + .26 * lum(c)), fond: () => [24, 62, 122], encre: [222, 236, 252], trait: 2, interne: 1.8, grain: .1, sansSol: true, texte: { c: [240, 246, 255], o: [255, 219, 120], s: [14, 38, 80] } },
  luxe: { nom: 'Noir et or', sombre: true, map: (c) => mix([14, 12, 12], [232, 190, 104], .1 + .78 * lum(c) ** 1.35), halo: .16, vignette: .55, grain: .1 },
  violet: { nom: 'Crépuscule violet', map: near(P('#60275f #504b92 #eb1764 #ffd51b #27d699 #14345a #f6d9e6 #f0a07c #8a5bb0 #ff8f5c #2b1a47'), .72), halo: .22, vignette: .3 },
};
// Styles 3D : « trois » règle la lumière et la caméra de volume.js ; le reste sert aux textes, aux graphiques et au dessin à plat de secours.
Object.assign(STYLES, {
  maquette: { nom: 'Maquette 3D', map: (c) => sat(c, 1.12), ombre: [5, 7, .25], vignette: .28, trois: { dalle: true, recul: 1.09, haut: .3, tourne: .26, fond: [[240, 220, 196], [206, 176, 152]], hemi: 2.4, cleK: 3.7, contre: [255, 226, 200], contreK: .7, expo: 1.08 } },
  argile: { nom: 'Pâte à modeler 3D', map: (c) => mix(sat(c, 1.5), WHITE, .16), halo: .12, trois: { dalle: true, recul: 1.07, haut: .26, tourne: .22, fond: [[164, 216, 232], [250, 226, 196]], hemi: 2.9, cleK: 3.2, mat: .48, doux: 7, contre: [255, 200, 210] } },
  soleil: { nom: 'Grand soleil 3D', map: (c) => sat(c, 1.2), vignette: .14, trois: { haut: .1, tourne: .24, hemi: 2.2, cleK: 4.4, mat: .85, doux: 2 } },
  nuit3d: { nom: 'Enquête 3D', sombre: true, map: (c) => (red(c) ? mix(c, [196, 40, 44], .6) : gold(c) ? mix(c, [214, 150, 70], .5) : mix(mix([26, 34, 46], [198, 212, 226], lum(c) ** 1.1), c, .2)), vignette: .5, grain: .1, trois: { dalle: true, sombre: true, film: true, recul: 1.1, haut: .34, tourne: .3, fond: [[20, 30, 46], [6, 9, 16]], hemi: 1.1, cleK: 3.4, cle: [186, 212, 244], contre: [80, 210, 230], contreK: 2.2, lampe: [255, 158, 66], lampes: 1, mat: .55, expo: 1.15 } },
  marbre: { nom: 'Marbre antique 3D', map: (c) => (red(c) ? mix(c, [176, 84, 58], .7) : gold(c) ? mix(c, [204, 164, 84], .6) : mix(mix([120, 110, 98], [246, 241, 230], lum(c) ** .6), c, .14)), vignette: .2, trois: { haut: .14, tourne: .24, hemi: 2.1, cleK: 4, mat: .5, doux: 3 } },
});
export const TROIS_D = Object.keys(STYLES).filter((k) => STYLES[k].trois);
export const styleDe = (ep) => (Object.hasOwn(STYLES, ep?.style ?? '') ? ep.style : 'tele');
const rnd = (a, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };

export class PenStyle extends Pen {
  // calque : deux feuilles transparentes pour cerner ou ombrer un personnage d'un seul contour
  constructor(c, w, h, cx, cy, z, S, calque, t) { super(c, w, h, cx, cy, z); Object.assign(this, { S, calque, base: c, w, h, n: 0, k: S.vit ? Math.floor(t * S.vit) % 4 : 0, seul: false }); }
  forme(pts, closed, col, width, smooth) {
    const { S, c } = this, b = (S.bord ?? 0) * Math.min(1.4, this.z), id = ++this.n; let xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); if (x1 < -80 || x0 > this.w + 80 || y1 < -80 || y0 > this.h + 80) return;
    const size = Math.max(x1 - x0, y1 - y0), small = size + (width ?? 0) < 11; let q = pts;
    if (b && !small) {
      const o = []; if (smooth) pts.forEach(([x, y], i) => { const a = i / pts.length * 2 * Math.PI, d = b * .8 * (Math.sin(3 * a + id + this.k) + .6 * Math.sin(5 * a + id * 2)); o.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); });
      else { const m = closed ? pts.length : pts.length - 1; for (let i = 0; i < m; i++) { const A = pts[i], B = pts[(i + 1) % pts.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]), s = Math.min(24, Math.max(1, Math.round(L / 34))); for (let j = 0; j < s; j++) { const u = j / s, e = i * 31 + j; o.push([A[0] + (B[0] - A[0]) * u + rnd(id + e, this.k) * b, A[1] + (B[1] - A[1]) * u + rnd(id * 3 + e, this.k + 7) * b]); } } if (!closed) o.push(pts.at(-1)); }
      q = o;
    }
    c.beginPath(); q.forEach((v, i) => c[i ? 'lineTo' : 'moveTo'](v[0], v[1])); if (closed) c.closePath(); c.lineCap = c.lineJoin = 'round';
    const f = css(S.map(col)), ink = this.seul ? S.interne : S.trait, edge = S.propre ? css(S.propre(col)) : S.encre && css(S.encre), sh = S.ombre && !S.ombreGroupe && !this.seul && size > 34;
    if (sh) { c.shadowColor = `rgba(30,20,20,${S.ombre[2] * .8})`; c.shadowOffsetX = S.ombre[0] * .6; c.shadowOffsetY = S.ombre[1] * .6; c.shadowBlur = 2; }
    if (closed) { c.fillStyle = f; c.fill(); if (sh) c.shadowColor = 'transparent'; if (ink && !small) { c.lineWidth = ink * Math.min(1.25, this.z); c.strokeStyle = edge; c.stroke(); } }
    else { if (ink && !small && width > 3) { c.lineWidth = width + ink * 2; c.strokeStyle = edge; c.stroke(); } c.lineWidth = Math.max(.6, width); c.strokeStyle = ink && width <= 3 && S.propre ? edge : f; c.stroke(); if (sh) c.shadowColor = 'transparent'; }
  }
  oval(x, y, rx, ry, col) { if (rx <= 0 || ry <= 0) return; const [a, b] = this.p(x, y), X = rx * this.z, Y = ry * this.z, n = Math.round(clamp(Math.max(X, Y) * 1.1, 10, 56)), o = []; for (let i = 0; i < n; i++) o.push([a + Math.cos(i / n * 2 * Math.PI) * X, b + Math.sin(i / n * 2 * Math.PI) * Y]); this.forme(o, true, col, 0, true); }
  rect(x, y, w, h, col, r = 0) { const R = Math.min(r, w / 2, h / 2), o = []; if (R < 1) o.push([x, y], [x + w, y], [x + w, y + h], [x, y + h]); else for (const [cx, cy, s] of [[x + R, y + R, 2], [x + w - R, y + R, 3], [x + w - R, y + h - R, 0], [x + R, y + h - R, 1]]) for (let k = 0; k <= 5; k++) { const a = (s + k / 5) * Math.PI / 2; o.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); } this.forme(o.map((q) => this.p(...q)), true, col); }
  poly(pts, col) { this.forme(pts.map((q) => this.p(...q)), true, col); }
  limb(pts, w, col) { this.forme(pts.map((q) => this.p(...q)), false, col, w * this.z); }
  sol(x, y, rx, ry) { if (this.S.sansSol) return; const [a, b] = this.p(x, y), c = this.base; c.fillStyle = 'rgba(20,16,24,.24)'; c.beginPath(); c.ellipse(a, b, rx * this.z, ry * this.z, 0, 0, 7); c.fill(); }
  ombre(x, y, w, h) { this.sol(x + w / 2, y + h / 2, w / 2, h / 2); }
  groupe(x, y, w, h, f) {
    const { S } = this, r = (S.groupe ?? 0) * Math.min(1.3, this.z); if (!r && !S.ombre) { this.seul = true; f(); this.seul = false; return; }
    const [a, b] = this.p(x, y), X = Math.floor(clamp(a - 14, 0, this.w)), Y = Math.floor(clamp(b - 14, 0, this.h)), W = Math.ceil(clamp(a + w * this.z + 14, 0, this.w)) - X, V = Math.ceil(clamp(b + h * this.z + 14, 0, this.h)) - Y; if (W < 2 || V < 2) return;
    const [L, M] = this.calque, l = L.getContext('2d'), m = M.getContext('2d'), c = this.base; l.clearRect(X, Y, W, V); this.c = l; this.seul = true; f(); this.c = c; this.seul = false;
    const stamp = (col, D, alpha = 1) => { m.globalCompositeOperation = 'source-over'; m.clearRect(X, Y, W, V); m.drawImage(L, X, Y, W, V, X, Y, W, V); m.globalCompositeOperation = 'source-in'; m.fillStyle = col; m.fillRect(X, Y, W, V); c.globalAlpha = alpha; for (const [u, v] of D) c.drawImage(M, X, Y, W, V, X + u, Y + v, W, V); c.globalAlpha = 1; };
    if (S.ombre) stamp('rgb(30,20,20)', [[S.ombre[0], S.ombre[1]]], S.ombre[2]); if (r) stamp(css(S.contour ?? S.encre), Array.from({ length: 12 }, (_, k) => [Math.cos(k * Math.PI / 6) * r, Math.sin(k * Math.PI / 6) * r])); c.drawImage(L, X, Y, W, V, X, Y, W, V);
  }
}
// Matières fixes posées sur l'image : grain du papier, trame d'imprimerie, bords assombris, lumière douce.
export function matiere(mk, W, V, S) {
  const L = []; let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  if (S.grain) { const c = mk(W, V), x = c.getContext('2d'), im = x.createImageData(W, V), a = S.grain * 46; for (let i = 0; i < W * V; i++) { const v = r(); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v < .5 ? 0 : 255; im.data[i * 4 + 3] = Math.abs(v - .5) * 2 * a; } x.putImageData(im, 0, 0); x.lineWidth = 1; for (let i = 0; i < 900 * S.grain; i++) { const p = r() * W, q = r() * V, g = r() * 6.3; x.strokeStyle = `rgba(${r() < .5 ? '60,45,35' : '255,250,240'},.16)`; x.beginPath(); x.moveTo(p, q); x.quadraticCurveTo(p + Math.cos(g) * 8, q + Math.sin(g) * 8, p + Math.cos(g + .6) * 17, q + Math.sin(g + .6) * 17); x.stroke(); } L.push([c, 'source-over', 1]); }
  if (S.points) { const c = mk(W, V), x = c.getContext('2d'); x.fillStyle = 'rgb(19,19,19)'; for (let j = 0, k = 0; j < V + 5; j += 4.5, k++) for (let i = k % 2 ? 4.5 : 0; i < W + 5; i += 9) { x.beginPath(); x.arc(i, j, 1.6 + .5 * Math.sin(i * .01) * Math.cos(j * .008), 0, 7); x.fill(); } L.push([c, 'soft-light', S.points]); }
  if (S.halo || S.vignette) { const c = mk(W, V), x = c.getContext('2d'), R = Math.hypot(W, V) / 2; if (S.halo) { const g = x.createRadialGradient(W / 2, V * .42, 0, W / 2, V * .42, R * .8); g.addColorStop(0, `rgba(255,246,214,${S.halo * .6})`); g.addColorStop(1, 'rgba(255,246,214,0)'); x.fillStyle = g; x.fillRect(0, 0, W, V); } if (S.vignette) { const g = x.createRadialGradient(W / 2, V * .5, R * .42, W / 2, V * .5, R); g.addColorStop(0, 'rgba(12,8,14,0)'); g.addColorStop(1, `rgba(12,8,14,${S.vignette})`); x.fillStyle = g; x.fillRect(0, 0, W, V); } L.push([c, 'source-over', 1]); }
  return (c) => { for (const [i, op, a] of L) { c.globalCompositeOperation = op; c.globalAlpha = a; c.drawImage(i, 0, 0); } c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; };
}
