// Personnages sans visage, animés par une posture : chaque posture est une liste de points, ce qui permet de glisser de l'une à l'autre.
import { clamp, mix } from './pinceau.js';
export const FOOT = 587;
export const GESTES = ['debout', 'marche', 'court', 'parle', 'ecoute', 'salue', 'montre', 'donne', 'porte', 'lit', 'mange', 'assis', 'chaise', 'reflechit', 'regard_baisse', 'triste', 'pleure', 'console', 'aide', 'ramasse', 'content', 'prie', 'ruku', 'sujud', 'doua', 'dort'];
export const ROLES = { homme: 1.5, femme: 1.42, vieux: 1.44, vieille: 1.36, garcon: 1.02, fille: 1 };
export const COIFFES = ['cheveux', 'voile', 'calotte', 'keffieh', 'aucune'];
const BASE = { hip: [0, 70], sh: [0, 117], head: [0, 160], kA: [2, 35], fA: [2, 5], kB: [-1, 35], fB: [-4, 5], eA: [5, 92], hA: [10, 70], eB: [-4, 92], hB: [-6, 70], tilt: [0, 0] };
export function pose(g, t) {
  const s = Math.sin, b = s(t * 2) * .7, P = structuredClone(BASE); P.sh[1] += b; P.head[1] += b; const set = (o) => Object.assign(P, o);
  const step = (w, len, lift, arm) => { const q = t * w, a = s(q) * len, c = Math.cos(q); set({ fA: [a, 5 + Math.max(0, c) * lift], fB: [-a, 5 + Math.max(0, -c) * lift], kA: [a * .5 + 4, 36 + Math.max(0, c) * lift * .6], kB: [-a * .5 + 4, 36 + Math.max(0, -c) * lift * .6] }); const u = s(q) * arm; P.eA = [-u * .45, 93]; P.hA = [4 - u, 72 + Math.abs(u) * .3]; P.eB = [u * .45, 93]; P.hB = [4 + u, 72 + Math.abs(u) * .3]; };
  switch (g) {
    case 'marche': step(8, 17, 8, 15); break;
    case 'court': step(13, 26, 18, 10); P.sh = [9, 115]; P.head = [15, 157]; P.eA = [P.hA[0] - 4, 95]; P.hA = [P.hA[0] + 14, 100]; P.eB = [P.hB[0] - 4, 95]; P.hB = [P.hB[0] + 14, 100]; break;
    case 'parle': set({ eA: [15, 97], hA: [30, 108 + s(t * 5) * 7] }); P.head[0] = s(t * 2.6) * 1.5; break;
    case 'salue': set({ eA: [20, 117], hA: [28 + s(t * 7) * 6, 146] }); break;
    case 'montre': set({ eA: [21, 115], hA: [44, 119] }); break;
    case 'donne': set({ eA: [18, 101], hA: [39, 104 + b], eB: [16, 99], hB: [36, 101] }); break;
    case 'porte': set({ eA: [14, 93], hA: [28, 94], eB: [13, 92], hB: [25, 91] }); break;
    case 'lit': set({ eA: [14, 94], hA: [27, 104], eB: [13, 93], hB: [25, 102], head: [5, 157], tilt: [.3, 0] }); break;
    case 'mange': { const k = .5 + .5 * s(t * 2.4); set({ eA: [18, 100 + k * 6], hA: [28 - k * 11, 96 + k * 50] }); break; }
    case 'assis': set({ hip: [0, 20], sh: [0, 67 + b], head: [0, 110 + b], kA: [27, 17], fA: [6, 5], kB: [-24, 17], fB: [10, 5], eA: [10, 42], hA: [22, 26], eB: [-8, 42], hB: [-14, 26] }); break;
    case 'chaise': set({ hip: [0, 47], sh: [0, 94 + b], head: [0, 137 + b], kA: [26, 47], fA: [26, 5], kB: [22, 45], fB: [20, 5], eA: [8, 69], hA: [22, 54], eB: [6, 68], hB: [18, 53] }); break;
    case 'reflechit': set({ eA: [17, 101], hA: [14, 143], head: [4, 158], tilt: [.12, 0] }); break;
    case 'regard_baisse': set({ sh: [2, 116 + b], head: [12, 151], tilt: [.75, 0], eA: [9, 92], hA: [5, 80], eB: [6, 92], hB: [8, 79] }); break;
    case 'triste': set({ sh: [4, 114 + b], head: [12, 152], tilt: [.55, 0], eA: [6, 90], hA: [8, 66] }); break;
    case 'pleure': { const q = s(t * 11) * 1.2; set({ sh: [4, 115 + q], head: [10, 152 + q], tilt: [.5, 0], eA: [20, 118 + q], hA: [22, 150 + q], eB: [17, 117], hB: [20, 146 + q] }); break; }
    case 'console': set({ sh: [3, 117 + b], head: [6, 158], tilt: [.2, 0], eA: [21, 110], hA: [41, 113 + s(t * 3) * 2] }); break;
    case 'aide': set({ sh: [13, 111], head: [23, 151], tilt: [.4, 0], eA: [28, 92], hA: [44, 72 + b], eB: [24, 90], hB: [40, 70] }); break;
    case 'ramasse': set({ hip: [-10, 58], sh: [22, 88], head: [48, 116], tilt: [.9, 0], kA: [10, 36], kB: [6, 34], eA: [33, 60], hA: [40, 27 + b * 2], eB: [28, 62], hB: [24, 44] }); break;
    case 'content': { const j = Math.abs(s(t * 5)) * 9; for (const k of ['hip', 'sh', 'head', 'kA', 'kB', 'fA', 'fB']) P[k][1] += j; set({ eA: [19, 128 + j], hA: [25, 158 + j], eB: [-19, 128 + j], hB: [-25, 158 + j] }); break; }
    case 'prie': set({ head: [5, 157 + b], tilt: [.4, 0], eA: [15, 97], hA: [3, 103], eB: [12, 95], hB: [8, 100] }); break;
    case 'ruku': set({ hip: [-14, 72], sh: [30, 84], head: [58, 86], tilt: [1.45, 0], kA: [-6, 37], fA: [-4, 5], kB: [-9, 37], fB: [-9, 5], eA: [22, 60], hA: [2, 42], eB: [18, 60], hB: [-2, 42] }); break;
    case 'sujud': set({ hip: [-20, 42], sh: [20, 24], head: [45, 21], tilt: [2.1, 0], kA: [-4, 10], fA: [-40, 7], kB: [-6, 10], fB: [-42, 7], eA: [33, 16], hA: [54, 6], eB: [30, 15], hB: [50, 5] }); break;
    case 'doua': set({ head: [1, 161 + b], tilt: [-.12, 0], eA: [15, 98], hA: [25, 124 + b], eB: [12, 98], hB: [17, 126 + b] }); break;
    case 'dort': set({ hip: [0, 17], sh: [-46, 18 + b], head: [-88, 20 + b], tilt: [-1.45, 0], kA: [34, 16], fA: [66, 9], kB: [30, 14], fB: [60, 9], eA: [-28, 22], hA: [-6, 24], eB: [-30, 14], hB: [-10, 14] }); break;
  }
  return P;
}
export const blend = (A, B, u) => u >= 1 ? B : Object.fromEntries(Object.keys(B).map((k) => [k, [A[k][0] + (B[k][0] - A[k][0]) * u, A[k][1] + (B[k][1] - A[k][1]) * u]]));
const LOW = ['assis', 'sujud', 'dort'];
// c : { role, habit, bas, coiffe, couleurCoiffe, peau, barbe, robe } avec des couleurs [r, g, b]. Renvoie le point de la main.
export function drawPerson(p, c, P, g, x, dir, tn, y = FOOT) {
  const z = ROLES[c.role] ?? 1.5, kid = z < 1.1, K = [0, 0, 0], at = ([u, v]) => [x + dir * u * z, y - v * z], L = (pts, w, col) => p.limb(pts.map(at), w * z, col);
  const skin = tn(c.peau), top = tn(c.habit), low = tn(c.bas), shoe = tn([84, 54, 42]), R = kid ? 22 : 18.5, [hx, hy] = P.head, a = P.tilt[0], flat = LOW.includes(g);
  p.oval(x + dir * (P.hip[0] + P.fA[0]) * .4 * z, y + 2, (flat ? 52 : 26) * z, 5 * z, mix(tn([40, 60, 50]), K, .2));
  if (g === 'chaise') { const w = tn([128, 86, 54]); L([[-14, 34], [-14, 3]], 5, w); L([[14, 34], [14, 3]], 5, w); L([[-16, 36], [16, 36]], 7, w); L([[-16, 36], [-18, 92]], 5, w); }
  const arm = (e, h, dark) => { L([P.sh, e], 13.5, mix(top, K, dark + .22)); L([e, h], 11, mix(top, K, dark + .22)); L([P.sh, e], 10.5, mix(top, K, dark)); L([e, h], c.robe ? 9.5 : 8.5, c.robe ? mix(top, K, dark) : mix(skin, K, dark)); const d = Math.hypot(h[0] - e[0], h[1] - e[1]) || 1; L([[h[0] - (h[0] - e[0]) / d * 2, h[1] - (h[1] - e[1]) / d * 2], h], 9, mix(skin, K, dark)); };
  arm(P.eB, P.hB, .22);
  const leg = (k, f, col) => { L([P.hip, k, [f[0], f[1] + 4]], 13, col); L([f, [f[0] + (g === 'dort' ? 0 : 8), f[1] + (g === 'dort' ? 6 : 0)]], 9, shoe); };
  leg(P.kB, P.fB, mix(c.robe ? top : low, K, .28)); leg(P.kA, P.fA, c.robe ? mix(top, K, .06) : low);
  if (c.robe && !flat) { const [ax, ay] = P.hip, l = Math.min(P.fA[0], P.fB[0], ax - 9) - 8, r = Math.max(P.fA[0], P.fB[0], ax + 9) + 8; if (g === 'chaise') L([P.hip, P.kA, [P.kA[0], 16]], 22, top); else p.poly([[ax - 15, ay + 4], [ax + 15, ay + 4], [r, 13], [l, 13]].map(at), top); }
  L([P.hip, P.sh], 30, top); if (!c.robe && !flat) { const [ax, ay] = P.hip, d = [P.sh[0] - ax, P.sh[1] - ay], n = Math.hypot(...d), q = [d[1] / n, -d[0] / n]; L([[ax - q[0] * 12.5, ay - q[1] * 12.5 + 1], [ax + q[0] * 12.5, ay + q[1] * 12.5 + 1]], 5, mix(top, K, .35)); }
  // tête : tournée vers l'avant (dir), inclinée de a
  const ca = Math.cos(a), sa = Math.sin(a), H = (u, v) => at([hx + u * ca + v * sa, hy - u * sa + v * ca]), arc = (r, f, e, dx = 0, dy = 0) => { const o = []; for (let k = 0; k <= 18; k++) { const q = (f + (e - f) * k / 18) * Math.PI / 180; o.push(H(dx + Math.cos(q) * r, dy + Math.sin(q) * r)); } return o; };
  const hat = tn(c.couleurCoiffe), old = c.role === 'vieux' || c.role === 'vieille';
  if (c.coiffe === 'voile') {
    const [sx, sy] = P.sh; p.poly([H(-R - 3, 2), H(R + 1, -4), at([sx + 17, sy - 6]), at([sx + 2, sy - 22]), at([sx - 18, sy - 8])], mix(hat, K, .08)); p.circle(...H(0, 0), (R + 4.5) * z, hat); p.oval(...H(5, -1), R * .74 * z, R * .84 * z, skin);
  } else {
    if (c.coiffe === 'keffieh') { const [sx, sy] = P.sh; p.poly([H(-R - 2, 6), H(2, 8), at([sx + 2, sy + 4]), at([sx - 20, sy - 14])], mix(hat, K, .1)); }
    p.circle(...H(0, 0), R * z, skin);
    if (c.barbe) p.poly(arc(R + .8, 262, 350), tn(old ? [226, 226, 222] : [62, 44, 36]));
    if (c.coiffe === 'cheveux') { p.poly([...arc(R + 1.5, 28, 222), H(-4, 4)], hat); if (c.role === 'fille') p.circle(...H(-R - 5, 2), 8 * z, hat); }
    if (c.coiffe === 'calotte') { p.poly(arc(R + 1.8, 18, 176), hat); p.limb([H(-R - .5, 3), H(R - .5, 7)], 4 * z, mix(hat, K, .16)); }
    if (c.coiffe === 'keffieh') { p.poly([...arc(R + 2.5, 22, 215), H(-6, 4)], hat); p.limb([H(-R - 1, 6), H(R - 1, 9)], 4.5 * z, tn([40, 36, 40])); }
  }
  if (g === 'lit') { const [bx, by] = [(P.hA[0] + P.hB[0]) / 2 + 6, P.hA[1] + 4]; p.poly([[bx - 5, by - 12], [bx + 16, by - 4], [bx + 13, by + 17], [bx - 8, by + 8]].map(at), tn([160, 60, 52])); p.poly([[bx - 4, by - 9], [bx + 13, by - 3], [bx + 11, by + 14], [bx - 7, by + 6]].map(at), tn([244, 238, 220])); }
  arm(P.eA, P.hA, 0); return at(P.hA);
}
