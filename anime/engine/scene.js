// Scènes libres : décor et objets décrits par des formes simples, plusieurs personnages qui se déplacent.
// Repère : x = 0 au centre, y = 0 aux pieds, y monte. Le sol commence à y = 42. Un adulte mesure 260.
import { clamp, css, mix, sg } from './pinceau.js';
import { FOOT, blend, drawPerson, pose } from './personnage.js';
import { DECORS, OBJETS, PERSONNAGES } from './bibliotheque.js';
export const FORMES = ['rect', 'oval', 'poly', 'ligne'], MOUVEMENTS = ['fixe', 'balance', 'flotte', 'traverse', 'tombe'];
const GY = 545, own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined), hex = (h, d = [150, 150, 150]) => (/^#[0-9a-f]{6}$/i.test(h ?? '') ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) : d);
export const chooseDecor = (m, id) => own(m?.decors, id) ?? own(DECORS, id), chooseObjet = (m, id) => own(m?.objets, id) ?? own(OBJETS, id), choosePerso = (m, id) => own(m?.personnages, id) ?? own(PERSONNAGES, id);
export { hex, look, same };
const look = (c) => ({ role: c.role, robe: !!c.robe, barbe: !!c.barbe, coiffe: c.coiffe, habit: hex(c.habit, [226, 140, 58]), bas: hex(c.bas, [52, 84, 132]), couleurCoiffe: hex(c.couleurCoiffe, [60, 44, 38]), peau: hex(c.peau, [240, 208, 176]) });

function shapes(p, list, X, Y, k, tn, s, rot = 0) {
  const c = Math.cos(rot), q = Math.sin(rot), P = (x, y) => [X + (x * c + y * q) * k, Y - (y * c - x * q) * k];
  for (const f of list ?? []) {
    const lit = s.lum[2] < .75, col = f.c === 'ciel' ? s.lum[1] : f.c === 'lampe' ? (lit ? [255, 220, 130] : tn([236, 226, 190])) : f.c === 'vitre' ? (lit ? [255, 214, 120] : tn([120, 170, 186])) : tn(hex(f.c));
    if (f.f === 'rect') { if (rot) { p.poly([P(f.x, f.y), P(f.x + f.w, f.y), P(f.x + f.w, f.y + f.h), P(f.x, f.y + f.h)], col); } else p.rect(X + f.x * k, Y - (f.y + f.h) * k, f.w * k, f.h * k, col, (f.r ?? 0) * k); }
    else if (f.f === 'oval') p.oval(...P(f.x, f.y), f.rx * k, f.ry * k, col);
    else if (f.pts) { const pts = []; for (let i = 0; i + 1 < f.pts.length; i += 2) pts.push(P(f.pts[i], f.pts[i + 1])); if (f.f === 'poly') p.poly(pts, col); else p.limb(pts, (f.e ?? 5) * k, col); }
  }
}
const same = (s) => s.i > 0 && s.q.decor === s.r.decor;
// Place d'un personnage à l'instant t : il marche de son ancienne place à la nouvelle, puis fait son geste.
export function place(s, t) {
  const at = t - s.start, len = s.r.t1 - s.start, cur = s.r.acteurs ?? [], old = same(s) ? s.q.acteurs ?? [] : null, out = [], side = (x) => (x < 0 ? -1 : 1) * 760;
  const go = (qui, x0, x1, g, dir, g0, dir0, tient, run) => {
    const d = Math.abs(x1 - x0), T = d > 22 ? Math.min(len * .8, Math.max(.5, d / (run ? 420 : 210))) : 0, w = run ? 'court' : 'marche';
    if (at < T) return out.push({ qui, tient, x: x0 + (x1 - x0) * at / T, dir: x1 > x0 ? 1 : -1, g: w, g0: g0 ?? w, u: sg(at, 0, .25) });
    const still = ['marche', 'court'].includes(g) ? 'debout' : g; out.push({ qui, tient, x: x1, dir: at < .2 && !T ? dir0 ?? dir : dir, g: still, g0: T ? w : g0 ?? still, u: sg(at - T, 0, .45) });
  };
  for (const c of cur) {
    const dir = c.vers === 'gauche' ? -1 : 1, b = old?.find((o) => o.qui === c.qui), moves = ['marche', 'court'].includes(c.action), run = c.action === 'court';
    if (b) { const g0 = ['marche', 'court'].includes(b.action) ? 'debout' : b.action; go(c.qui, b.x, c.x, c.action, dir, g0, b.vers === 'gauche' ? -1 : 1, c.tient, run); }
    else go(c.qui, old ? side(c.x || -dir) : moves ? c.x - dir * (run ? 420 : 280) : c.x, c.x, c.action, dir, null, null, c.tient, run);
  }
  for (const o of old ?? []) if (!cur.some((c) => c.qui === o.qui)) { const x1 = side(o.x || 1), T = Math.abs(x1 - o.x) / 300; if (at < T) out.push({ qui: o.qui, tient: o.tient, x: o.x + (x1 - o.x) * at / T, dir: x1 > 0 ? 1 : -1, g: 'marche', g0: 'marche', u: 1 }); }
  return out;
}
const focus = (r) => { const L = r.acteurs ?? []; return L.length ? clamp(L.reduce((n, c) => n + c.x, 0) / L.length, -160, 160) : 0; };
// Cadrage commun aux styles dessinés et aux styles 3D.
export function cadre(s, t, tall) { const u = same(s) ? sg(t, s.start, s.start + 1.2) : 1, zm = same(s) ? s.zoom : { large: 0, proche: .5, plante: 1 }[s.r.cadre] ?? 0; return { zm, F: focus(s.q) + (focus(s.r) - focus(s.q)) * u, z: (tall ? 1.2 : 1) * (1 + .4 * zm) * (1 + .025 * clamp((t - s.r.t0) / (s.r.t1 - s.r.t0))) }; }
export function drawScene({ a, W, H, tall, tl, t, s, monde, sky, plume, S, fond }) {
  const d = chooseDecor(monde, s.r.decor) ?? DECORS.rue, { F, zm, z } = cadre(s, t, tall), lu0 = s.lum[2], lu = d.interieur ? Math.max(.78, lu0) : lu0, tn = (c) => mix([8, 12, 30], c, .25 + .75 * lu);
  const cx = F * zm, cy = (tall ? GY - 120 : 360) + (tall ? 0 : 1) * (GY - 473) * zm, p = plume(cx, cy, z, t), hz = p.p(0, GY)[1], y0 = cy - H / 2 / z;
  if (d.interieur) { a.fillStyle = fond(tn(hex(d.fond, [214, 196, 166]))); a.fillRect(0, 0, W, H); }
  else { const g = a.createLinearGradient(0, 0, 0, Math.max(1, hz)); g.addColorStop(0, fond(s.lum[0])); g.addColorStop(1, fond(s.lum[1])); a.fillStyle = g; a.fillRect(0, 0, W, H); sky(tl, t, s, p, cx, y0, z);
    if (d.fond) { const c = tn(hex(d.fond)), pts = [[-900, GY]]; for (let x = -900; x <= 900; x += 20) pts.push([x, GY - 70 * (.72 + .28 * Math.sin(x * .006 + 2))]); p.poly([...pts, [900, GY]], c); } }
  const sol = tn(hex(d.sol, [150, 134, 110])); p.rect(-1000, GY, 2000, 900, sol); p.rect(-1000, GY, 2000, d.interieur ? 9 : 5, mix(sol, [0, 0, 0], .25)); if (d.interieur) p.rect(-1000, GY - 12, 2000, 12, mix(tn(hex(d.fond)), [0, 0, 0], .22));
  shapes(p, d.formes, 0, FOOT, 1, tn, s);
  const at = t - s.start, len = s.r.t1 - s.start, things = (front) => (s.r.objets ?? []).forEach((o, i) => {
    if (!!o.devant !== front) return; const f = chooseObjet(monde, o.quoi); if (!f) return; let { x, y = 0 } = o, r = 0; const m = o.mouvement;
    if (m === 'balance') r = Math.sin(t * 2 + i) * .09; if (m === 'flotte') y += Math.sin(t * 1.8 + i) * 9; if (m === 'traverse') x = -800 + 1600 * clamp(at / len); if (m === 'tombe') y += 420 * (1 - Math.min(1, at / .9)); if (y < 6 && y >= 0) p.sol(x, FOOT + 1, 26 * (o.taille ?? 1), 5 * (o.taille ?? 1), mix(sol, [0, 0, 0], .28));
    const k = o.taille ?? 1; p.groupe(x - 130 * k, FOOT - y - 230 * k, 260 * k, 260 * k, () => shapes(p, f, x, FOOT - y, k, tn, s, r));
  });
  things(false);
  for (const c of place(s, t)) { const who = choosePerso(monde, c.qui); if (!who) continue; const P = blend(pose(c.g0, t), pose(c.g, t), c.u), o = c.tient && chooseObjet(monde, c.tient); p.groupe(c.x - 220, FOOT - 350, 440, 375, () => { const [hx, hy] = drawPerson(p, look(who), P, c.g, c.x, c.dir, tn); if (o) shapes(p, o, hx, hy + 6, .7, tn, s); }); }
  things(true); if (!S) { a.fillStyle = 'rgba(0,0,0,.14)'; a.fillRect(0, 0, W, H); }
}
