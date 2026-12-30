// Personnages vectoriels style anime. Origine : le sol entre les pieds, y vers le haut négatif.
const INK = '#3b2233';
export const LOOKS = {
  adam:   { L: 150, T: 128, S: 50, hair: '#2f2a4a', hairHi: '#6f6bb0', skin: '#fbd9bd', skinSh: '#eeb597', iris: ['#5b3416', '#c07a2f'], top: '#f2653a', topSh: '#c9432b', pants: '#3c4f86', pantsSh: '#2b3a68', shoe: '#ffffff', kid: true, style: 'boy' },
  salma:  { L: 122, T: 112, S: 44, hair: '#6b3524', hairHi: '#c47a4c', skin: '#fde0c8', skinSh: '#f1bb9f', iris: ['#1d5a4a', '#49b98f'], top: '#ffc94d', topSh: '#e59b2f', pants: '#8a5bb0', pantsSh: '#694389', shoe: '#e85d75', kid: true, style: 'girl', dress: true },
  father: { L: 300, T: 215, S: 88, hair: '#2a2230', hairHi: '#5d5370', skin: '#f2c8a4', skinSh: '#dba27e', iris: ['#3a2314', '#8a5a30'], top: '#4f8a8b', topSh: '#386869', pants: '#4a4453', pantsSh: '#363140', shoe: '#5a3b2e', style: 'father' },
  mother: { L: 285, T: 190, S: 68, scarf: '#d9728b', scarfSh: '#b14f6c', skin: '#fbd9bd', skinSh: '#eeb597', iris: ['#5b3416', '#c07a2f'], top: '#7a4a78', topSh: '#5a3459', pants: '#7a4a78', pantsSh: '#5a3459', shoe: '#5a3b2e', style: 'scarf', dress: true },
  grandma:{ L: 235, T: 180, S: 72, scarf: '#f7f1e6', scarfSh: '#d8cbbb', skin: '#f3cfb0', skinSh: '#d9a688', iris: ['#3b3b4d', '#8088a8'], top: '#4b6a9b', topSh: '#354e78', pants: '#4b6a9b', pantsSh: '#354e78', shoe: '#3d3a4d', style: 'scarf', dress: true, glasses: true, old: true },
};
// brow: angle (+ = colère), by: hauteur, lid: paupière, low: paupière basse, iris: taille, curve: sourire
const E = {
  neutral:   { brow: 0, by: 0, lid: 0.06, low: 0, iris: 1, curve: 0.25, w: 11 },
  happy:     { brow: -0.1, by: -5, lid: 0, low: 0.28, iris: 1.05, curve: 1, w: 17, blush: 0.6 },
  laugh:     { brow: -0.15, by: -9, shut: 1, curve: 1, w: 21, open: 0.55, blush: 0.9 },
  gentle:    { brow: -0.16, by: -3, lid: 0.2, low: 0.15, iris: 1, curve: 0.75, w: 13, blush: 0.35 },
  sad:       { brow: -0.36, by: 0, lid: 0.24, low: 0, iris: 0.95, curve: -0.6, w: 11, wet: 0.5 },
  guilty:    { brow: -0.34, by: 2, lid: 0.34, low: 0.05, iris: 0.9, curve: -0.5, w: 9, sweat: 1, down: 1 },
  cry:       { brow: -0.46, by: -3, lid: 0.12, low: 0.24, iris: 0.95, curve: -0.9, w: 15, open: 0.25, tears: 1, wet: 1, blush: 0.7 },
  fear:      { brow: -0.4, by: -9, lid: 0, low: 0, iris: 0.66, curve: -0.6, w: 12, open: 0.12, sweat: 1, shade: 0.5, tremble: 1 },
  shock:     { brow: -0.2, by: -15, lid: 0, low: 0, iris: 0.6, curve: -0.1, w: 12, open: 0.6, sweat: 1 },
  angry:     { brow: 0.42, by: 5, lid: 0.18, low: 0.1, iris: 0.86, curve: -0.8, w: 17, vein: 1 },
  determined:{ brow: 0.24, by: 1, lid: 0.08, low: 0.05, iris: 1, curve: 0.5, w: 13 },
  think:     { brow: -0.14, by: -2, lid: 0.2, low: 0, iris: 0.95, curve: -0.15, w: 9, down: 0.8 },
};
export const EMOTIONS = Object.keys(E);
// [épaule, coude] en radians, bras droit puis gauche ; 0 = vers le bas, + = vers l'extérieur
const P = {
  idle: [[0.16, 0.1], [0.16, 0.1]], hips: [[0.75, -1.75], [0.75, -1.75]], chest: [[0.12, 0.1], [0.42, -2.35]],
  point: [[0.16, 0.1], [1.35, 0.12]], pointBack: [[1.4, 0.1], [0.16, 0.1]], open: [[0.75, 0.75], [0.75, 0.75]],
  ball: [[0.35, -1.5], [0.35, -1.5]], throw: [[0.7, 0.3], [2.1, 0.35]],
};
export const POSES = Object.keys(P);

const path = (c, d) => { c.beginPath(); for (const [k, ...a] of d) c[k](...a); };
const M = (x, y) => ['moveTo', x, y], l = (x, y) => ['lineTo', x, y], q = (...a) => ['quadraticCurveTo', ...a], b = (...a) => ['bezierCurveTo', ...a], Z = ['closePath'];
function shape(c, d, fill, lw = 3.6, ink = INK) {
  path(c, d); if (fill) { c.fillStyle = fill; c.fill(); }
  if (lw) { c.strokeStyle = ink; c.lineWidth = lw; c.lineJoin = c.lineCap = 'round'; c.stroke(); }
}
function shaded(c, d, fill, sh, shadeFn, lw = 3.6) {
  path(c, d); c.fillStyle = fill; c.fill();
  c.save(); c.clip(); c.fillStyle = sh; shadeFn(c); c.restore();
  shape(c, d, null, lw);
}
const line = (c, d, w = 3, col = INK) => shape(c, d, null, w, col);

export const headY = (look) => -(look.L + look.T + 78);
const noise = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

function arm(c, k, side, pose) {
  const [a, e] = pose, ua = k.T * 0.56, fa = k.T * 0.5, w = k.kid ? 27 : k.style === 'father' ? 44 : 36;
  const sx = side * (k.S - w * 0.32), sy = -(k.L + k.T) + w * 0.62;
  const ex = sx + side * Math.sin(a) * ua, ey = sy + Math.cos(a) * ua;
  const hx = ex + side * Math.sin(a + e) * fa, hy = ey + Math.cos(a + e) * fa;
  const short = k.kid && k.style === 'boy';
  c.lineCap = c.lineJoin = 'round';
  const seg = (pts, ww, col) => { for (const [cw, cc] of [[ww + 7, INK], [ww, col]]) { c.strokeStyle = cc; c.lineWidth = cw; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); } };
  const mx = sx + (ex - sx) * 0.62, my = sy + (ey - sy) * 0.62;
  const r = w * 0.48;
  c.beginPath(); c.arc(hx, hy, r, 0, 7); c.fillStyle = k.skin; c.fill(); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke();
  if (Math.abs(a) > 1.2 && e < 0.2) { // doigt pointé
    const dx = side * Math.sin(a + e), dy = Math.cos(a + e);
    seg([[hx, hy], [hx + dx * r * 1.9, hy + dy * r * 1.9]], r * 0.55, k.skin);
  }
  if (short) { seg([[sx, sy], [ex, ey], [hx, hy]], w * 0.62, k.skin); seg([[sx, sy], [mx, my]], w, k.top); }
  else seg([[sx, sy], [ex, ey], [ex + (hx - ex) * 0.86, ey + (hy - ey) * 0.86]], w, k.top);
  c.strokeStyle = k.topSh; c.lineWidth = w * 0.3; c.beginPath();
  const o = w * 0.3; c.moveTo(sx - o * side, sy + 5); c.lineTo((short ? mx : ex) - o * side * Math.cos(a), (short ? my : ey) + o * Math.sin(a)); c.stroke();
}

function lower(c, k) {
  const { L, S } = k, H = -L - 6;
  if (k.dress) {
    const hem = k.kid ? -48 : -14, W = S * (k.kid ? 1.5 : 1.32);
    for (const s of [-1, 1]) { shape(c, [M(s * 8, hem - 6), l(s * 26, hem - 6), l(s * 25, -10), l(s * 9, -10), Z], k.kid ? '#fff4ea' : k.pants); shoe(c, k, s); }
    shaded(c, [M(-S * 0.8, H), q(-W * 0.95, hem * 1.5 + H * 0.2, -W, hem), q(0, hem + 16, W, hem), q(W * 0.95, hem * 1.5 + H * 0.2, S * 0.8, H), Z], k.pants, k.pantsSh, () => {
      for (const x of [-0.62, 0.05, 0.6]) { path(c, [M(x * W * 0.5, H), l(x * W - 12, hem + 20), l(x * W + 14, hem + 20), Z]); c.fill(); }
    });
    return;
  }
  for (const s of [-1, 1]) {
    const w = S * 0.4;
    shaded(c, [M(s * 3, H), l(s * S * 0.86, H), l(s * (S * 0.2 + w), -12), l(s * S * 0.17, -12), Z], k.pants, k.pantsSh, () => c.fillRect(s > 0 ? 0 : -S * 0.42, H, S * 0.3, L));
    shoe(c, k, s);
  }
}
function shoe(c, k, s) { const x = s * k.S * (k.dress ? 0.34 : 0.42), w = k.kid ? 22 : 30; shape(c, [M(x - w, 0), q(x - w, -19, x, -19), q(x + w, -19, x + w, 0), Z], k.shoe); }

function torso(c, k) {
  const { L, T, S } = k, top = -(L + T), bot = -L + 4, wst = S * (k.kid ? 0.84 : k.dress ? 0.78 : 0.86);
  shape(c, [M(-14, top - 18), l(14, top - 18), l(17, top + 12), l(-17, top + 12), Z], k.skinSh, 3);
  const d = [M(-S * 0.42, top), q(-S * 0.95, top + 3, -S, top + 28), q(-S * 0.92, (top + bot) / 2, -wst, bot), q(0, bot + 9, wst, bot), q(S * 0.92, (top + bot) / 2, S, top + 28), q(S * 0.95, top + 3, S * 0.42, top), q(0, top + (k.kid ? 16 : 26), -S * 0.42, top), Z];
  shaded(c, d, k.top, k.topSh, () => {
    path(c, [M(-S - 9, top), l(-S * 0.55, top), q(-S * 0.75, (top + bot) / 2, -S * 0.4, bot + 10), l(-S - 9, bot + 10), Z]); c.fill();
    path(c, [M(-40, top), q(0, top + 58, 40, top), Z]); c.fill();
  });
  if (k.style === 'boy') { // étoile sur le tee-shirt
    c.fillStyle = '#ffe9a8'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 8 : 19, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(a) * r, top + T * 0.52 + Math.sin(a) * r); } c.closePath(); c.fill();
  } else if (k.style === 'father') {
    shape(c, [M(-26, top + 2), l(0, top + 40), l(26, top + 2), l(36, top + 10), l(12, top + 60), l(0, top + 42), l(-12, top + 60), l(-36, top + 10), Z], '#e9f3ee', 3);
    line(c, [M(0, top + 44), l(0, bot + 2)], 2.6); c.fillStyle = '#e9f3ee'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(8, top + 74 + i * 34, 3.6, 0, 7); c.fill(); }
    c.fillStyle = '#3b2d2a'; c.fillRect(-wst, bot - 9, wst * 2, 13); c.fillStyle = '#d9b45a'; c.fillRect(-9, bot - 10, 18, 15);
  } else if (k.style === 'girl') {
    shape(c, [M(-24, top + 4), q(-26, top + 28, -4, top + 22), l(0, top + 14), l(4, top + 22), q(26, top + 28, 24, top + 4), Z], '#fff4ea', 3);
  }
}

function eye(c, k, x, y, s, e, blink, look, t) {
  const w = (k.kid ? 20.5 : k.old ? 14.5 : 17) * (1 - 0.16 * Math.max(0, s * look)), h = k.kid ? 25 : k.old ? 14 : k.style === 'father' ? 15.5 : 19.5;
  const lid = Math.min(1, (e.lid ?? 0) + blink), ink = '#2c1a28';
  c.save(); c.translate(x, y);
  if (e.shut || lid > 0.86) {
    const up = e.shut ? -1 : 1;
    line(c, [M(-w, up * -3 + 3), q(0, 3 + up * (e.shut ? 15 : 8), w, up * -3 + 3)], k.kid ? 5.5 : 4.6, ink);
    if (!k.old) line(c, [M(s * w, up * -3 + 3), l(s * (w + 6), up * -3 + (e.shut ? 6 : -1))], 3.6, ink);
    return c.restore();
  }
  const top = -h + h * 1.7 * lid, bot = h * (0.94 - (e.low ?? 0));
  const d = [M(-w, h * 0.16), b(-w * 0.9, top * 1.02, w * 0.75, top * 1.08, w, h * 0.02), b(w * 0.92, bot * 1.05, -w * 0.72, bot * 1.12, -w, h * 0.16), Z];
  path(c, d); c.fillStyle = '#fffdfb'; c.fill();
  c.save(); c.clip();
  const shake = e.tremble ? Math.sin(t * 46) * 0.9 : 0;
  const ix = look * w * 0.24 + shake, iy = 1 + (e.down ?? 0) * h * 0.2, rw = w * 0.69 * e.iris, rh = h * 0.86 * e.iris;
  const g = c.createLinearGradient(0, iy - rh, 0, iy + rh); g.addColorStop(0, k.iris[0]); g.addColorStop(0.45, k.iris[0]); g.addColorStop(1, k.iris[1]);
  c.fillStyle = g; c.beginPath(); c.ellipse(ix, iy, rw, rh, 0, 0, 7); c.fill(); c.lineWidth = 2.4; c.strokeStyle = ink; c.stroke();
  c.fillStyle = '#1d1018'; c.beginPath(); c.ellipse(ix, iy - rh * 0.05, rw * 0.44, rh * 0.46, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(ix, iy + rh * 0.62, rw * 0.6, rh * 0.26, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(70,40,80,.24)'; c.fillRect(-w, top - 4, w * 2, h * 0.42);
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(ix - rw * 0.36, iy - rh * 0.42, rw * 0.33, rh * 0.27, -0.3, 0, 7); c.fill();
  c.beginPath(); c.arc(ix + rw * 0.4, iy + rh * 0.36, rw * 0.15, 0, 7); c.fill();
  if (e.wet) { c.fillStyle = `rgba(190,232,255,${0.7 * e.wet})`; c.beginPath(); c.ellipse(Math.sin(t * 9) * 1.5, bot, w, h * 0.27, 0, 0, 7); c.fill(); }
  c.restore();
  // cil supérieur épais, effilé
  c.fillStyle = ink; path(c, [M(-w - 1, h * 0.2), b(-w * 0.95, top * 1.06 - 2, w * 0.75, top * 1.12 - 3, w + 1, h * 0.06), b(w * 0.8, top * 0.9 + 4, -w * 0.8, top * 0.86 + 4, -w - 1, h * 0.2), Z]); c.fill();
  if (k.style !== 'father' && !k.old) { line(c, [M(s * w * 0.96, 0), l(s * (w + 7), -5)], 3.6, ink); line(c, [M(s * w * 0.86, -h * 0.34), l(s * (w + 4), -h * 0.52)], 2.8, ink); }
  line(c, [M(-w * 0.5, bot * 1.01), q(0, bot * 1.1, w * 0.55, bot * 0.96)], k.kid ? 1.4 : 1.8, k.kid ? '#d79a8c' : '#8a5560');
  line(c, [M(-w * 0.75, top - 6), q(0, top - 11, w * 0.75, top - 6)], 1.6, k.skinSh);
  c.restore();
}

function mouth(c, k, x, y, e, m) {
  const w = e.w * (1 - m * 0.12), cv = e.curve * 7, o = m * (k.kid ? 25 : 23);
  c.save(); c.translate(x, y);
  if (o < 2.5) { line(c, [M(-w, -cv * 0.5), q(0, cv, w, -cv * 0.5)], 3.4, '#6b2f3a'); return c.restore(); }
  const d = [M(-w, -cv * 0.5), q(0, cv * 0.35 - 2, w, -cv * 0.5), b(w * 0.92, o * 0.95 + cv * 0.4, -w * 0.92, o * 0.95 + cv * 0.4, -w, -cv * 0.5), Z];
  path(c, d); c.fillStyle = '#8c2f3d'; c.fill(); c.save(); c.clip();
  c.fillStyle = '#f08a8a'; c.beginPath(); c.ellipse(0, o * 0.86 + cv * 0.3, w * 0.7, o * 0.36, 0, 0, 7); c.fill();
  if (o > 8) { c.fillStyle = '#fff'; c.fillRect(-w, -9, w * 2, 11 + Math.min(4, o * 0.12)); }
  c.restore(); line(c, d, 2.8, '#5b2230'); c.restore();
}

const FACE = (lx, w = 63) => [M(-w, -20), b(-w - 1, 18, -w + 5, 44, -w * 0.56 + lx * 0.5, 62), q(-12 + lx, 82, lx, 82), q(12 + lx, 82, w * 0.56 + lx * 0.5, 62), b(w - 5, 44, w + 1, 18, w, -20), b(w, -92, -w, -92, -w, -20), Z];

function hairBack(c, k, lx, sway) {
  if (k.style === 'girl') {
    for (const s of [-1, 1]) {
      const x = s * 70 - lx * 0.8, sw = sway * 7;
      shaded(c, [M(x - s * 6, -30), b(x + s * 46, -44, x + s * 52 + sw, 26, x + s * 26 + sw, 84), b(x + s * 20 + sw, 60, x - s * 12, 50, x - s * 6, -30), Z], k.hair, 'rgba(40,15,20,.35)', () => { c.beginPath(); c.ellipse(x + s * 2, 40, 17, 60, 0, 0, 7); c.fill(); });
      shape(c, [M(x, -34), l(x + s * 20, -50), l(x + s * 18, -24), Z], '#e85d75', 3); shape(c, [M(x, -34), l(x - s * 14, -54), l(x - s * 17, -28), Z], '#e85d75', 3);
    }
  }
  shape(c, [M(-68 - lx * 0.3, 14), b(-92, -104, 92, -104, 68 - lx * 0.3, 14), q(40, 44, 0, 40), q(-40, 44, -68 - lx * 0.3, 14), Z], k.hair);
}
function hairFront(c, k, lx) {
  let d;
  if (k.style === 'father') d = [M(-66, 2), b(-78, -70, -44, -104, 6, -100), b(62, -100, 80, -58, 66, 2), l(58, -26), q(52, -46, 40 + lx, -52), q(10 + lx, -40, -22 + lx, -56), q(-44 + lx * 0.6, -48, -57, -26), Z];
  else if (k.style === 'boy') d = [M(-68, 20), q(-84, -14, -76, -42), l(-90, -50), q(-76, -64, -62, -76), l(-68, -94), q(-44, -96, -26, -98), l(-14, -118), q(4, -104, 18, -100), l(38, -112), q(44, -96, 58, -82), l(80, -80), q(74, -62, 76, -44), l(88, -32), q(78, -8, 68, 20), l(56, -14), q(48, 0, 40 + lx, 6), q(38 + lx, -18, 26 + lx, -34), q(20 + lx, -10, 4 + lx, 4), q(-2 + lx, -18, -14 + lx, -34), q(-22 + lx, -10, -40 + lx, 2), q(-40 + lx, -14, -48 + lx * 0.7, -26), q(-58, -6, -68, 20), Z];
  else d = [M(-68, 24), b(-86, -78, -44, -102, 0, -102), b(44, -102, 86, -78, 68, 24), q(58, 4, 54, -22), q(46 + lx, -14, 34 + lx, -6), q(34 + lx, -20, 26 + lx, -30), q(10 + lx, -10, -8 + lx, -6), q(-8 + lx, -20, -14 + lx, -30), q(-28 + lx, -12, -44 + lx, -8), q(-54, -4, -68, 24), Z];
  shape(c, d, k.hair);
  c.save(); path(c, d); c.clip();
  c.strokeStyle = k.hairHi; c.lineCap = 'round'; c.globalAlpha = 0.8; c.lineWidth = 8;
  path(c, [M(-52 + lx, -58), q(-30 + lx, -78, -8 + lx, -76)]); c.stroke(); c.lineWidth = 6; path(c, [M(10 + lx, -76), q(26 + lx, -74, 38 + lx, -64)]); c.stroke();
  c.globalAlpha = 1; c.restore();
}

function scarfFront(c, k, lx) {
  const S = k.S;
  // ouverture du visage découpée dans le foulard
  c.beginPath();
  for (const [f, ...a] of [M(0, -104), b(66, -106, 92, -54, 84, 12), b(82, 48, 70, 74, 58, 94), q(S * 1.02, 104, S * 1.02, 146), q(20, 186, -S * 1.02, 146), q(-S * 1.02, 104, -58, 94), b(-70, 74, -82, 48, -84, 12), b(-92, -54, -66, -106, 0, -104), Z]) c[f](...a);
  for (const [f, ...a] of [M(lx, -56), b(-44 + lx, -58, -62 + lx * 0.7, -22, -59 + lx * 0.7, 14), b(-56 + lx * 0.7, 54, -26 + lx, 83, lx, 83), b(26 + lx, 83, 56 + lx * 0.7, 54, 59 + lx * 0.7, 14), b(62 + lx * 0.7, -22, 44 + lx, -58, lx, -56), Z]) c[f](...a);
  c.fillStyle = k.scarf; c.fill('evenodd'); c.save(); c.clip('evenodd'); c.fillStyle = k.scarfSh;
  path(c, [M(-92, -20), q(-66, 40, -36, 96), l(-S * 1.1, 180), l(-100, 180), Z]); c.fill();
  path(c, [M(-44, 84), q(4, 122, 62, 74), q(30, 146, -56, 132), Z]); c.fill();
  c.strokeStyle = k.scarfSh; c.lineWidth = 5; path(c, [M(20, -98), q(66, -78, 74, -6)]); c.stroke(); path(c, [M(62, 100), q(20, 150, -34, 160)]); c.stroke();
  c.restore();
  c.beginPath();
  for (const [f, ...a] of [M(0, -104), b(66, -106, 92, -54, 84, 12), b(82, 48, 70, 74, 58, 94), q(S * 1.02, 104, S * 1.02, 146), q(20, 186, -S * 1.02, 146), q(-S * 1.02, 104, -58, 94), b(-70, 74, -82, 48, -84, 12), b(-92, -54, -66, -106, 0, -104), Z, M(lx, -56), b(-44 + lx, -58, -62 + lx * 0.7, -22, -59 + lx * 0.7, 14), b(-56 + lx * 0.7, 54, -26 + lx, 83, lx, 83), b(26 + lx, 83, 56 + lx * 0.7, 54, 59 + lx * 0.7, 14), b(62 + lx * 0.7, -22, 44 + lx, -58, lx, -56), Z]) c[f](...a);
  c.strokeStyle = INK; c.lineWidth = 3.6; c.lineJoin = 'round'; c.stroke();
}

function head(c, k, st) {
  const e = E[st.emo] ?? E.neutral, lx = st.look * 11, t = st.t;
  const m = Math.max(st.talk, st.speaking ? 0 : e.open ?? 0);
  if (!k.scarf) hairBack(c, k, lx, st.sway);
  if (!k.scarf) for (const s of [-1, 1]) if (s * st.look < 0.5) shaded(c, [M(s * 60, 0), q(s * 80, -8, s * 76, 14), q(s * 73, 32, s * 59, 30), Z], k.skin, k.skinSh, () => { c.beginPath(); c.arc(s * 66, 15, 7, 0, 7); c.fill(); }, 3);
  shaded(c, FACE(lx), k.skin, k.skinSh, () => {
    path(c, [M(-70, -100), l(70, -100), l(70, -22), q(30 + lx, k.scarf ? -38 : -8, lx, k.scarf ? -42 : -10), q(-34 + lx, k.scarf ? -36 : -4, -56, 6), q(-52, 48, -18 + lx, 76), l(-70, 90), Z]); c.fill();
  });
  if (k.style === 'father') { // barbe courte
    c.save(); path(c, FACE(lx)); c.clip(); c.fillStyle = k.hair; c.globalAlpha = 0.93;
    path(c, [M(-70, 4), l(-58, 6), q(-50 + lx * 0.4, 40, -28 + lx, 42), q(lx, 34, 28 + lx, 42), q(50 + lx * 0.4, 40, 58, 6), l(70, 4), l(70, 90), l(-70, 90), Z]); c.fill();
    c.globalAlpha = 1; c.fillStyle = k.skin; c.beginPath(); c.ellipse(lx * 1.1, 57, 20, 9 + m * 7, 0, 0, 7); c.fill(); c.restore(); line(c, FACE(lx), 3.6);
  }
  const ex = lx * 1.25, ey = k.kid ? 17 : 10, gap = k.kid ? 30 : 27;
  if (e.blush) for (const s of [-1, 1]) { const g = c.createRadialGradient(ex + s * 40, 40, 1, ex + s * 40, 40, 17); g.addColorStop(0, `rgba(245,110,110,${0.5 * e.blush})`); g.addColorStop(1, 'rgba(245,110,110,0)'); c.fillStyle = g; c.fillRect(ex + s * 40 - 18, 22, 36, 36); }
  if (e.shade) { const g = c.createLinearGradient(0, -60, 0, 34); g.addColorStop(0, `rgba(70,80,150,${e.shade})`); g.addColorStop(1, 'rgba(70,80,150,0)'); c.save(); path(c, FACE(lx)); c.clip(); c.fillStyle = g; c.fillRect(-80, -100, 160, 140); c.restore(); }
  for (const s of [-1, 1]) eye(c, k, ex + s * gap * (1 - 0.1 * Math.max(0, s * st.look)), ey, s, e, st.blink, st.look, t);
  line(c, [M(lx * 1.7 - 1, k.kid ? 37 : 32), q(lx * 1.7 + 4 * Math.sign(st.look || 1), k.kid ? 40 : 38, lx * 1.7 - 2, k.kid ? 41 : 40)], 2.6, '#b8705f');
  if (k.old) { for (const s of [-1, 1]) line(c, [M(ex + s * 22, 40), q(ex + s * 30, 47, ex + s * 28, 57)], 2, k.skinSh); }
  mouth(c, k, lx * 1.2, 57, e, m);
  if (k.glasses) { for (const s of [-1, 1]) { c.beginPath(); c.ellipse(ex + s * gap, ey + 2, 22, 19, 0, 0, 7); c.fillStyle = 'rgba(255,255,255,.13)'; c.fill(); c.strokeStyle = '#9a7434'; c.lineWidth = 3; c.stroke(); } line(c, [M(ex - 6, ey), q(ex, ey - 5, ex + 6, ey)], 3, '#9a7434'); }
  if (e.tears) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const p = (t * 0.8 + i * 0.5 + (s > 0 ? 0.25 : 0)) % 1; c.globalAlpha = 1 - p * p; shape(c, [M(ex + s * (gap + 4), 36 + p * 40), q(ex + s * (gap + 12), 50 + p * 40, ex + s * (gap + 4), 52 + p * 40), q(ex + s * (gap - 4), 50 + p * 40, ex + s * (gap + 4), 36 + p * 40), Z], '#bfe9ff', 1.8, '#5aa5d6'); c.globalAlpha = 1; }
  if (k.scarf) scarfFront(c, k, lx); else hairFront(c, k, lx);
  for (const s of [-1, 1]) {
    c.save(); c.translate(ex + s * gap, (k.kid ? -19 : -13) + e.by); c.rotate(s * -e.brow);
    const bw = k.kid ? 14 : 17, th = k.style === 'father' ? 8 : k.kid ? 5 : 4;
    c.fillStyle = k.old ? '#a39a9c' : k.hair ?? '#4a2f2a'; path(c, [M(-bw * s, th * 0.5), q(0, -th * 1.4, bw * s, 0), q(0, th * 0.3, -bw * s, th * 0.9), Z]); c.fill(); c.restore();
  }
  if (e.sweat) { const p = (t * 0.45) % 1, y = -26 + p * 36; c.globalAlpha = 1 - p; shape(c, [M(54, y), q(64, y + 16, 54, y + 19), q(44, y + 16, 54, y), Z], '#cfeeff', 2, '#5aa5d6'); c.globalAlpha = 1; }
  if (e.vein) { c.save(); c.translate(46, -62); const z = 1 + Math.sin(t * 12) * 0.12; c.scale(z, z); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); line(c, [M(4, 13), q(5, 5, 13, 4)], 4.5, '#d92f3c'); } c.restore(); }
}

// st : { x, y, scale, emo, pose, look, talk (0..1), speaking, t, seed }
export function drawCharacter(c, look, st) {
  const k = LOOKS[look]; if (!k) return;
  const t = Math.floor(st.t * 12) / 12, sd = st.seed ?? 0;
  const period = 2.7 + noise(sd + 3) * 1.6, ph = (t + noise(sd + 9) * period) % period, blink = ph < 0.09 ? 0.6 : ph < 0.2 ? 1 : ph < 0.28 ? 0.5 : 0;
  const br = Math.sin(t * 2.1 + sd * 2), e = E[st.emo] ?? E.neutral, tr = e.tremble ? Math.sin(t * 50) * 1.4 : 0;
  c.save(); c.translate(st.x, st.y); c.scale(st.scale ?? 1, st.scale ?? 1);
  c.fillStyle = 'rgba(40,20,50,.22)'; c.beginPath(); c.ellipse(0, 2, k.S * 1.45, 13, 0, 0, 7); c.fill();
  const [r, a] = P[st.pose] ?? P.idle, swing = br * 0.025 + (st.talk ?? 0) * 0.05;
  const back = st.pose === 'pointBack' || st.pose === 'throw';
  c.translate(tr, 0); lower(c, k);
  c.save(); c.translate(0, br * 1.4);
  const drawArms = (list) => list.forEach(([s, p]) => arm(c, k, s, [p[0] + swing, p[1]]));
  if (back) drawArms([[-1, r]]); torso(c, k); 
  const over = st.pose === 'chest' || st.pose === 'ball' || st.pose === 'hips';
  if (!over) drawArms(back ? [[1, a]] : [[-1, r], [1, a]]);
  else if (st.pose === 'chest') drawArms([[-1, r]]);
  c.save(); c.translate(0, headY(k) + br * 0.8 - (st.talk ?? 0) * 2.5);
  c.rotate((e.down ? 0.035 * (st.look < 0 ? -1 : 1) : 0) + Math.sin(t * 1.3 + sd) * 0.012 + (st.emo === 'laugh' ? Math.sin(t * 14) * 0.025 : 0));
  const hs = k.kid ? 1.04 : 0.98; c.scale(hs, hs);
  head(c, k, { emo: st.emo, look: st.look ?? 0, talk: st.talk ?? 0, speaking: st.speaking, t, blink, sway: Math.sin(t * 1.7 + sd) });
  c.restore();
  if (over) { if (st.pose === 'ball') ball(c, 0, -(k.L + k.T * 0.42) + Math.abs(Math.sin(t * 3.14)) * -8, 30, t); drawArms(st.pose === 'chest' ? [[1, a]] : [[-1, r], [1, a]]); }
  c.restore(); c.restore();
}

export function ball(c, x, y, r, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = '#fff'; c.fill(); c.save(); c.clip();
  c.fillStyle = '#e8453c'; for (let i = 0; i < 3; i++) { c.rotate(2.094); path(c, [M(0, 0), q(r * 0.7, r * 0.1, r * 1.1, -r * 0.6), l(r * 0.3, -r * 1.2), Z]); c.fill(); }
  c.restore(); c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(-r * 0.3, -r * 0.4, r * 0.18, 0, 7); c.fill();
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.lineWidth = 3.6; c.strokeStyle = INK; c.stroke(); c.restore();
}
