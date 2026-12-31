// Style « Vieille télé » pour le navigateur : reprise fidèle de theme_tele.py (même format d'épisode, mêmes décors).
import { SR } from './sound.js'; import { Pen, clamp, css, mix, sg } from './pinceau.js'; import { drawScene } from './scene.js'; import { drawVisuel } from './visuels.js'; import { drawVolume, volume } from './volume.js'; import { PenStyle, STYLES, matiere, styleDe } from './styles.js';
export const FPS = 30, FORMATS = { '9x16': [720, 1280], '16x9': [1280, 720] };
const GY = 545, SX = 850, FOOT = 587, PI = Math.PI;
export const LIGHTS = { matin: [[92, 110, 160], [226, 160, 110], .85], jour: [[60, 128, 176], [150, 190, 190], 1], soir: [[70, 60, 110], [206, 120, 84], .72], nuit: [[10, 16, 40], [30, 40, 78], .42] };
export const ACTIONS = ['repos', 'marche', 'seme', 'arrose', 'salue', 'reflechit'], PLANTS = { rien: 0, pousse: 1, fleur: 2, arbre: 3 }, ZOOMS = { large: 0, proche: .5, plante: 1 };
const WHITE = [246, 249, 252], GOLD = [255, 220, 140], RED = [206, 58, 52];
export const strip = (t = '') => t.replace(/[\u064b-\u0652]/g, '').replace(/[.،,]+\s*$/, '');

export function validate(ep) {
  const e = [], L = ep.repliques ?? []; if (!ep.titre?.trim()) e.push('Donnez un titre.'); if (!L.length) e.push('Ajoutez au moins une réplique.');
  L.forEach((r, i) => { const n = `Réplique ${i + 1}`; if (!r.voix?.trim()) e.push(`${n} : le texte est vide.`); if (['hadith', 'ayah'].includes(r.type) && !(r.source?.trim() && r.verifie === true)) e.push(`${n} : indiquez la source et cochez « Texte et source vérifiés ».`); });
  return e;
}
export function timeline(ep, dur) {
  let t = 1, prev = { lumiere: 'matin', plante: 'rien', cadre: 'large', actions: ['marche'] }; const out = [];
  ep.repliques.forEach((r, i) => {
    const d = dur[i] ?? Math.max(1.5, strip(r.voix).length / 11), cur = { ...prev, actions: ['repos'], oiseaux: false };
    for (const k of ['lumiere', 'plante', 'cadre', 'actions', 'oiseaux', 'jour', 'decor', 'acteurs', 'objets']) if (r[k] !== undefined) cur[k] = r[k];
    out.push({ ...cur, t0: t, t1: t + d, type: r.type ?? 'recit', etiquette: r.etiquette, camera: r.camera, source: r.source, texte: r.texte || strip(r.voix), visuel: r.visuel }); t += d + (r.pause ?? .55); prev = cur;
  });
  return { tl: out, total: t + 1.4 };
}
function state(tl, t) {
  let i = 0; tl.forEach((r, k) => { if (t >= r.t0 - .35) i = k; }); const r = tl[i], q = tl[Math.max(0, i - 1)], start = r.t0 - .35, u = sg(t, start, r.t0 + .9);
  const light = (n, s, e) => { if (n !== 'jours') return LIGHTS[n]; const c = .5 + .5 * Math.cos((t - s) / Math.max(.1, e - s) * 6 * PI), a = LIGHTS.nuit, b = LIGHTS.jour; return [mix(a[0], b[0], c), mix(a[1], b[1], c), a[2] + (b[2] - a[2]) * c]; };
  const A = light(q.lumiere === 'jours' ? 'jour' : q.lumiere, 0, 1), B = light(r.lumiere, r.t0, r.t1), lum = [mix(A[0], B[0], u), mix(A[1], B[1], u), A[2] + (B[2] - A[2]) * u];
  const grow = sg(t, r.t0, Math.max(r.t0 + 1.4, r.t1 - .2)), plant = PLANTS[q.plante] + (PLANTS[r.plante] - PLANTS[q.plante]) * (i ? grow : 1), zoom = ZOOMS[q.cadre] + (ZOOMS[r.cadre] - ZOOMS[q.cadre]) * u;
  const acts = r.actions?.length ? r.actions : ['repos'], span = (r.t1 - start) / acts.length, k = Math.min(acts.length - 1, Math.max(0, Math.trunc((t - start) / span)));
  let day = r.jour ?? q.jour ?? 1; if (r.lumiere === 'jours') { const d0 = q.jour ?? 1; day = Math.round(d0 + (day - d0) * clamp((t - r.t0) / (r.t1 - r.t0))); }
  return { r, q, i, start, lum, plant, zoom, act: acts[k], at: t - start - k * span, span, bird: r.oiseaux ? sg(t, r.t0, r.t0 + 1.6) : 0, day };
}
function bird(p, x, y, t, c, fly) {
  const f = fly ? Math.sin(t * 17) * 13 : -4; p.oval(x, y, 15, 9, c); p.circle(x + 13, y - 7, 7, c); p.poly([[x + 19, y - 9], [x + 28, y - 6], [x + 19, y - 4]], [240, 180, 70]);
  p.poly([[x - 7, y - 3], [x + 7, y - 3], [x - 6, y - f - 5]], mix(c, [255, 255, 255], .3)); p.poly([[x - 13, y], [x - 28, y - 6], [x - 25, y + 5]], c); p.circle(x + 15, y - 9, 1.6, [20, 20, 30]);
}
function plant(p, s, t, tn) {
  const v = s.plant, base = GY + 34, g = Math.min(1, v), b = clamp(v - 1), tr = clamp(v - 2); if (v <= 0) return; const green = tn([96, 186, 88]), sw = Math.sin(t * 1.7) * 5 * g;
  if (tr > 0) {
    const h = 150 + 120 * tr, k6 = tr ** .6; p.poly([[SX - 9 - 13 * tr, base], [SX + 9 + 13 * tr, base], [SX + 6 + 4 * tr + sw * .4, base - h], [SX - 6 - 4 * tr + sw * .4, base - h]], tn([122, 82, 52]));
    for (const [dx, dy, r, k] of [[-78, 6, 62, 0], [80, 0, 64, 0], [-34, -58, 72, .12], [40, -64, 70, .12], [0, -8, 78, .2]]) p.circle(SX + sw + dx * k6, base - h + dy * k6, r * k6, mix(tn([62, 138, 74]), tn([150, 214, 110]), k + .12));
    if (tr > .6) for (const [dx, dy] of [[-92, 20], [-48, -52], [8, 22], [52, -70], [96, 14], [30, -18], [-22, -96]]) p.circle(SX + sw + dx, base - h + dy, 11 * (tr - .6) / .4, tn([228, 84, 70])); return;
  }
  const h = 150 * g + 75 * b; p.limb([[SX, base], [SX + sw * .4, base - h * .5], [SX + sw, base - h]], 10, green);
  for (const q of [-1, 1]) { const L = 74 * sg(g, .4, 1), y = base - h * (q < 0 ? .55 : .68), e = 34 * L / 74; if (L > 4) p.poly([[SX, y], [SX + q * L * .35, y - e], [SX + q * L * .8, y - e], [SX + q * L, y - e / 2], [SX + q * L * .6, y + 6]], mix(green, tn([190, 240, 130]), q > 0 ? .25 : 0)); }
  if (b > 0) { for (let k = 0; k < 7; k++) { const a = k * 2 * PI / 7 + t * .05; p.circle(SX + sw + Math.cos(a) * 30 * b, base - h + Math.sin(a) * 30 * b, 19 * b, tn([232, 96, 120])); } p.circle(SX + sw, base - h, 18 * b, tn([255, 212, 96])); } else p.circle(SX + sw, base - h, 10 * g, tn([140, 214, 110]));
}
function person(p, s, t, tn) {
  const { act, at, span } = s, z = 2.05, skin = tn([244, 226, 204]), tunic = tn([226, 140, 58]), pants = tn([52, 84, 132]), boot = tn([92, 56, 40]), K = [0, 0, 0];
  const walk = act === 'marche', x = 500 - (walk ? 300 * (1 - sg(at, 0, span * .85)) : 0), amp = walk && at < span * .84 ? 1 : 0, pour = act === 'arrose' ? sg(at, .25, .7) * (1 - sg(at, span - .4, span)) : 0;
  let up = { repos: .1, marche: .25, seme: .75, arrose: .55 + .4 * pour, salue: .95, reflechit: .5 }[act]; if (['salue', 'seme', 'reflechit'].includes(act)) up = .1 + (up - .1) * sg(at, 0, .5); if (act === 'salue') up += Math.sin(t * 6) * .04;
  const ph = t * 9, st = Math.sin(ph) * 16 * amp, la = Math.max(0, -Math.cos(ph)) * 7 * amp, lb = Math.max(0, Math.cos(ph)) * 7 * amp; p.ombre(x - 60, FOOT - 6, 125, 14, tn([52, 100, 56]), 7);
  for (const [hx, dx, l, c] of [[3, 4 - st, lb, mix(pants, K, .28)], [-2, -2 + st, la, pants]]) { p.limb([[x + hx * z, FOOT - 68 * z], [x + dx * z, FOOT - (9 + l) * z]], 13.5 * z, c); p.limb([[x + dx * z, FOOT - (5 + l) * z], [x + (dx + 9) * z, FOOT - (5 + l) * z]], 10 * z, boot); }
  const br = Math.sin(t * 2) * .6; p.rect(x - 15 * z, FOOT - (132 + br) * z, 30 * z, (76 + br) * z, tunic, 12 * z); p.rect(x - 15 * z, FOOT - 76 * z, 30 * z, 6 * z, mix(tunic, K, .35));
  const tilt = act === 'reflechit' ? 5 * sg(at, 0, .6) : 0; p.circle(x + tilt * z, FOOT - (160 + br - tilt * .4) * z, 18.5 * z, skin);
  const lerp = (a, b) => a + (b - a) * up, sx = x + z, sy = FOOT - 116 * z, ex = sx + lerp(7, 22) * z, ey = sy + lerp(26, -6) * z; let hx = ex + lerp(5, 22) * z, hy = ey + lerp(20, -24) * z;
  if (act === 'reflechit') { const k = sg(at, 0, .5); hx += (x + 14 * z - hx) * k; hy += (FOOT - 143 * z - hy) * k; }
  p.limb([[sx, sy], [ex, ey], [hx, hy]], 15.5 * z, mix(tunic, K, .45)); p.limb([[sx, sy], [ex, ey]], 11 * z, mix(tunic, WHITE, .12)); p.limb([[ex, ey], [hx, hy]], 9.5 * z, skin);
  if (act === 'seme') { const u = sg(at, span * .35, span * .8); if (u < 1) p.circle(hx + 12 + (SX - hx - 12) * u, hy + (GY + 34 - hy) * u * u, 9, GOLD); }
  if (act === 'arrose') {
    const a = .55 * pour, co = Math.cos(a) * 1.75, si = Math.sin(a) * 1.75, R = (u, v) => [hx + u * co - v * si, hy + u * si + v * co], red = tn(RED);
    p.limb([R(44, 34), R(80, 2)], 12, red); p.poly([R(2, 4), R(48, 4), R(44, 44), R(6, 44)], red); p.limb([R(4, 14), R(47, 14)], 4, tn([240, 120, 100])); p.limb([R(72, -5), R(89, 11)], 7, tn([240, 190, 120])); p.limb([R(2, 4), R(10, -16), R(38, -16), R(48, 4)], 5.5, red);
    if (at > .6 && at < span - .3) { const [nx, ny] = R(83, 4); for (let k = 0; k < 26; k++) { const u = (t * 2.1 + k / 26) % 1; p.circle(nx + u * 44 + (k % 5 - 2) * 7, ny + u * u * (GY + 34 - ny), 4.5, mix([120, 200, 240], [210, 240, 255], k % 3 / 3)); } }
  }
}
// monde : ce que l'épisode a dessiné lui-même { decors, objets, personnages }
export function createTele(mk, format, monde = {}) {
  const [W, H] = FORMATS[format], tall = H > W, A = mk(W, H), a = A.getContext('2d'), B = mk(W, H), b = B.getContext('2d'), S1 = mk(W >> 2, H >> 2), S2 = mk(W >> 4, H >> 4), O = mk(W, H), O2 = mk(W, H), o2 = O2.getContext('2d'), G = mk(W, H), g2 = G.getContext('2d');
  { const o = O.getContext('2d'), im = o.createImageData(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const rx = x / (W / 2) - 1, ry = y / (H / 2) - 1, cx = Math.max(29 - x, x - (W - 30), 0), cy = Math.max(29 - y, y - (H - 30), 0), out = x < 5 || y < 5 || x > W - 6 || y > H - 6 || Math.hypot(cx, cy) > 24; im.data[(y * W + x) * 4 + 3] = out ? 255 : 255 * (1 - (y % 2 ? .905 : 1) * Math.max(.72, 1 - .18 * (.75 * rx * rx + .95 * ry * ry))); } o.putImageData(im, 0, 0); }
  const st = styleDe(monde), S = st === 'tele' ? null : STYLES[st], calque = S && [mk(W, H), mk(W, H)], poser = S && matiere(mk, W, H, S), fond = (c) => css(S ? (S.fond ?? S.map)(c) : c), plume = (cx, cy, z, t) => (S ? new PenStyle(a, W, H, cx, cy, z, S, calque, t) : new Pen(a, W, H, cx, cy, z));
  const deux = (n) => Math.round(n).toString(16).padStart(2, '0'), cssDe = S && ((h) => `#${S.map([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))).map((x) => deux(clamp(x, 0, 255))).join('')}`), lieu = (r) => (r.visuel ? `visuel ${r.t0}` : r.decor ?? 'jardin');
  const fr = monde.langue === 'fr', font = (px) => { a.font = `800 ${px}px "Cairo Tele", Cairo`; };
  const wrap = (t, w) => { const L = []; let cur = ''; for (const m of t.split(/\s+/)) { const n = cur ? `${cur} ${m}` : m; if (cur && a.measureText(n).width > w) { L.push(cur); cur = m; } else cur = n; } return [...L, cur]; };
  const label = (t, x, y, px, col, stroke = 4) => { font(px); a.textAlign = 'center'; a.textBaseline = 'middle'; a.direction = fr ? 'ltr' : 'rtl'; a.lineJoin = 'round'; if (stroke) { a.lineWidth = stroke * 2; a.strokeStyle = S?.texte?.s ? css(S.texte.s) : 'rgb(10,16,24)'; a.strokeText(t, x, y); } a.fillStyle = css(col); a.fillText(t, x, y); };
  function decor(tl, t, s) {
    const [top, bot, lu] = s.lum, tn = (c) => mix([8, 12, 30], c, .25 + .75 * lu), tree = Math.max(0, s.plant - 2), z = (tall ? 720 / 690 * (1 - .12 * tree) : 1 - .14 * tree) * (1 + (tall ? .3 : .5) * s.zoom);
    const cx = (tall ? 690 : 640) + (SX - 750) * s.zoom * (tall ? .4 : .75), cy = (tall ? GY - 120 : 360) + (GY - 473) * s.zoom * (tall ? 0 : 1) - 60 * tree, p = plume(cx, cy, z, t), hz = p.p(0, GY)[1], y0 = cy - H / 2 / z, r = s.r;
    const gr = a.createLinearGradient(0, 0, 0, Math.max(1, hz)); gr.addColorStop(0, fond(top)); gr.addColorStop(1, fond(bot)); a.fillStyle = gr; a.fillRect(0, 0, W, H); sky(tl, t, s, p, cx, y0, z);
    ground(p, s, t, tn, lu);
  }
  function sky(tl, t, s, p, cx, y0, z) {
    const [top, bot, lu] = s.lum, r = s.r;
    if (lu < .6) for (let k = 0; k < 70; k++) p.circle((k * 197) % 1500 - 100, y0 + (k * 83) % 520, 1.7, mix(bot, WHITE, .75 * (1 - lu)));
    let ax, ay, night;
    if (r.lumiere === 'jours') { const u = (((t - r.t0) / (r.t1 - r.t0) * 3 + .25) % 1 + 1) % 1; ax = cx - W / 2 / z + (u * 2 % 1) * W / z; ay = y0 + 210 - Math.sin((u * 2 % 1) * PI) * 110; night = u >= .5; }
    else { night = lu < .5; ax = cx + (W / 2 / z) * (r.lumiere === 'soir' ? .62 : -.6); ay = r.lumiere === 'soir' ? GY - 90 : r.lumiere === 'matin' ? GY - 150 : y0 + 170; if (tl[Math.max(0, s.i - 1)].lumiere !== r.lumiere) ay += 260 * (1 - sg(t, r.t0 - .35, r.t0 + 1.6)); }
    if (night) { p.circle(ax, ay, 32, [232, 236, 244]); p.circle(ax + 14, ay - 8, 28, mix(top, bot, clamp((ay - y0) / (GY - y0)))); } else p.circle(ax, ay, 44, mix([255, 196, 110], [255, 224, 140], lu));
    for (const [x0, y, q] of [[120, 110, 1], [820, 60, 1.25], [480, 250, .8]]) { const x = (x0 + t * 9) % 1500 - 100, c = mix(top, [236, 240, 240], .55 * lu); for (const [dx, dy, rr] of [[-38, 6, 20], [-12, -6, 28], [20, 0, 24], [44, 8, 17]]) p.circle(x + dx * q, y0 + 60 + y + dy * q, rr * q, c); }
  }
  function ground(p, s, t, tn, lu) {
    for (const [col, h, ph] of [[tn([92, 150, 132]), 92, .0045], [tn([66, 126, 96]), 54, .0071]]) { const pts = [[-400, GY]]; for (let x = -400; x <= 1700; x += 20) pts.push([x, GY - h * (.72 + .28 * Math.sin(x * ph + h))]); p.poly([...pts, [1700, GY]], col); }
    p.rect(1080, GY - 150, 160, 150, tn([206, 176, 136])); p.poly([[1060, GY - 150], [1160, GY - 222], [1260, GY - 150]], tn([168, 74, 56])); p.rect(1140, GY - 80, 42, 80, tn([104, 66, 44]), 4); p.rect(1096, GY - 112, 30, 32, lu < .75 ? [255, 214, 120] : tn([120, 170, 186]), 3);
    for (let x = -388; x < 1060; x += 58) p.rect(x, GY - 62, 15, 66, tn([196, 150, 102]), 5); p.rect(-400, GY - 46, 1462, 9, tn([172, 126, 82])); p.rect(-400, GY, 2100, 900, tn([78, 140, 74]));
    for (let k = 0; k < 170; k++) { const x = (k * 137) % 1900 - 300, y = GY + 10 + (k * 53) % 520; p.limb([[x, y], [x + 3, y - 9]], 2, tn([112, 176, 92])); }
    p.oval(SX, GY + 35, 135, 27, tn(s.act === 'arrose' ? [78, 48, 32] : [112, 72, 46])); for (let k = 0; k < 12; k++) p.circle(SX - 95 + k * 17, GY + 28 + (k * 7) % 18, 3, tn([146, 100, 66]));
    p.groupe(SX - 230, GY - 400, 460, 450, () => plant(p, s, t, tn)); p.groupe(130, GY - 370, 760, 430, () => person(p, s, t, tn));
    if (s.bird) [[SX - 95, GY - 205], [SX + 70, GY - 262], [SX + 150, GY + 22]].forEach(([bx, by], k) => { let v = clamp(s.bird * 1.5 - k * .22); v = v * v * (3 - 2 * v); bird(p, bx - (1 - v) * 640, by - (1 - v) * 160 + (v >= 1 ? Math.sin(t * 6 + k) * 3 : 0), t + k, tn([[226, 226, 232], [120, 170, 220], [232, 190, 110]][k]), v < 1); });
    if (!S) { a.fillStyle = 'rgba(0,0,0,.16)'; a.fillRect(0, 0, W, H); }
  }
  function texts(s, t) {
    const r = s.r, holy = r.type !== 'recit';
    if (r.etiquette || s.day > 1) { const T = r.etiquette || (fr ? `Jour ${s.day}` : '') || `اليوم ${String(s.day).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])}`, y = tall ? 110 : 48; font(30); const w = Math.max(200, a.measureText(T).width + 48); a.fillStyle = 'rgb(12,20,30)'; a.beginPath(); a.moveTo(72, y); a.arcTo(60 + w, y, 60 + w, y + 58, 12); a.arcTo(60 + w, y + 58, 60, y + 58, 12); a.arcTo(60, y + 58, 60, y, 12); a.arcTo(60, y, 60 + w, y, 12); a.fill(); label(T, 60 + w / 2, y + 30, 30, WHITE, 0); }
    if (t < r.t0 - .05 || t > r.t1 + .4) return;
    const fs = tall ? (holy ? 46 : 44) : 46, lh = fs * 1.55; font(fs); const rows = wrap(r.texte, W * (tall ? .84 : .86)); let cy = H * (tall ? .775 : .905) - (rows.length - 1) * lh / 2 * (tall ? 1 : 2);
    if (holy && r.source) { cy -= tall ? 0 : 30; label(r.source, W / 2, cy + rows.length * lh - lh * .1, 25, S?.texte?.s ? S.texte.c : WHITE, 3); } const T = S?.texte; if (T?.boite) rows.forEach((x, k) => { font(fs); const w = a.measureText(x).width + 34; a.fillStyle = css(T.boite); a.fillRect(W / 2 - w / 2, cy + (k - .5) * lh + 3, w, lh - 6); }); rows.forEach((x, k) => label(x, W / 2, cy + k * lh, fs, T ? (holy ? T.o : T.c) : holy ? GOLD : WHITE, T?.boite ? 0 : 4));
  }
  // ctx reçoit l'image finie, à sa propre taille.
  return function draw(ctx, tl, total, t) {
    const s = state(tl, t); a.setTransform(1, 0, 0, 1, 0, 0); a.globalAlpha = 1; if (s.r.visuel) drawVisuel({ a, W, H, tall, t, r: s.r, fr, S, fond, cssDe }); else if (S?.trois && volume()) drawVolume({ a, W, H, tall, t, s, monde, S }); else if (s.r.decor && s.r.decor !== 'jardin') drawScene({ a, W, H, tall, tl, t, s, monde, sky, plume, S, fond }); else decor(tl, t, s);
    if (s.i && lieu(s.q) !== lieu(s.r)) { const k = 1 - (t - s.start) / .3; if (k > 0) { a.fillStyle = `rgba(0,0,0,${k})`; a.fillRect(0, 0, W, H); } }
    if (S) poser(a); texts(s, t);
    if (S) { const k = clamp(Math.min(t / .5, (total - t) / .6)); if (k < 1) { a.fillStyle = `rgba(0,0,0,${1 - k})`; a.fillRect(0, 0, W, H); } ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(A, 0, 0, ctx.canvas.width, ctx.canvas.height); return; }
    b.globalCompositeOperation = 'source-over'; b.fillStyle = '#000'; b.fillRect(0, 0, W, H);
    [['#f00', 2], ['#0f0', 0], ['#00f', -2]].forEach(([col, dx]) => { o2.globalCompositeOperation = 'copy'; o2.drawImage(A, dx, 0); o2.globalCompositeOperation = 'multiply'; o2.fillStyle = col; o2.fillRect(0, 0, W, H); b.globalCompositeOperation = 'lighter'; b.drawImage(O2, 0, 0); });
    // Le halo s'ajoute après l'assombrissement des bords : sinon les tons clairs saturent et jaunissent.
    b.globalCompositeOperation = 'source-over'; b.drawImage(O, 0, 0); g2.globalCompositeOperation = 'source-over'; g2.globalAlpha = 1; g2.fillStyle = '#000'; g2.fillRect(0, 0, W, H); g2.globalCompositeOperation = 'lighter';
    for (const [c, g] of [[S1, .24], [S2, .085]]) { const x = c.getContext('2d'); x.imageSmoothingEnabled = g2.imageSmoothingEnabled = true; x.imageSmoothingQuality = g2.imageSmoothingQuality = 'high'; x.drawImage(A, 0, 0, c.width, c.height); g2.globalAlpha = g; g2.drawImage(c, 0, 0, W, H); }
    g2.globalAlpha = 1; g2.globalCompositeOperation = 'source-over'; g2.drawImage(O, 0, 0); b.globalCompositeOperation = 'lighter'; b.drawImage(G, 0, 0); b.globalCompositeOperation = 'source-over';
    const k = clamp(Math.min(t / .5, (total - t) / .6)); if (k < 1) { b.fillStyle = `rgba(0,0,0,${1 - k})`; b.fillRect(0, 0, W, H); }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(B, 0, 0, ctx.canvas.width, ctx.canvas.height);
  };
}
// Nappe douce, eau et oiseaux de synthèse : aucun instrument.
export function soundtrack(tl, total, voices) {
  const n = Math.floor(total * SR), y = new Float32Array(n); let sd = 1; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 * 2 - 1; };
  for (const [f, g] of [[110, .5], [165, .3], [220, .2]]) { const p = rnd() * 3 + 3; for (let i = 0; i < n; i++) { const t = i / SR; y[i] += Math.sin(2 * PI * f * t + p) * g * (.6 + .4 * Math.sin(2 * PI * t / (11 + f % 7))) * .016; } }
  tl.forEach((r, k) => {
    const v = voices[k]; if (v) { const o = Math.round(r.t0 * SR); for (let i = 0; i < v.length && o + i < n; i++) y[o + i] += v[i] * 1.45; }
    const st = r.t0 - .35, acts = r.actions?.length ? r.actions : ['repos'], sp = (r.t1 - st) / acts.length;
    acts.forEach((a, m) => { if (a !== 'arrose') return; const i0 = Math.round((st + m * sp + .6) * SR), i1 = Math.min(n, Math.round((st + (m + 1) * sp - .3) * SR)); let l = 0; for (let i = i0; i < i1; i++) { l += (rnd() - l) * .3; y[i] += l * .06 * Math.min(1, (i - i0) / (.15 * SR), (i1 - i) / (.15 * SR)); } });
    if (r.oiseaux) for (let q = 0; q < 5; q++) { const o = Math.round((r.t0 + .8 + q * .42) * SR), L = Math.round(.11 * SR); for (let i = 0; i < L && o + i < n; i++) { const u = i / SR; y[o + i] += Math.sin(2 * PI * (2600 * u + 5200 * u * u * (q % 2 ? 1 : -1))) * Math.sin(PI * i / L) * .045; } }
  });
  for (let i = 0; i < n; i++) { const t = i / SR; y[i] = Math.tanh(y[i] * Math.min(1, t / .4, (total - t) / .8)); } return y;
}
