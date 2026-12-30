// Décors 1920x1080. `paint*` : partie fixe (mise en cache) ; `live*` : partie animée.
const INK = '#4a3340';
export const W = 1920, H = 1080;
const T = {
  day:     { sky: ['#6fc3f0', '#d9f3fb'], wall: ['#f8e6c8', '#efd2a8'], floor: ['#c98f5c', '#a96f45'], beam: 'rgba(255,244,200,.34)', tint: null },
  morning: { sky: ['#8fd0f2', '#fff0d2'], wall: ['#fdeed0', '#f6d9ad'], floor: ['#d39a63', '#b67c4c'], beam: 'rgba(255,236,170,.5)', tint: 'rgba(255,214,140,.10)' },
  evening: { sky: ['#5b4a8c', '#ff9d6b'], wall: ['#efbf97', '#c98a7a'], floor: ['#9a6048', '#6f4240'], beam: 'rgba(255,150,80,.36)', tint: 'rgba(110,50,110,.20)' },
  night:   { sky: ['#141c45', '#34457d'], wall: ['#5e6aa3', '#454f86'], floor: ['#4c4572', '#352f57'], beam: 'rgba(160,190,255,.16)', tint: 'rgba(24,26,84,.26)' },
};
const grad = (c, x0, y0, x1, y1, ...s) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach((k, i) => g.addColorStop(i / (s.length - 1), k)); return g; };
const R = (c, x, y, w, h, f, r = 0, lw = 4) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (f) { c.fillStyle = f; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); } };
const rnd = (i) => { const x = Math.sin(i * 91.7 + 3) * 43758.5453; return x - Math.floor(x); };
export function cloud(c, x, y, s, col = '#fff', sh = 'rgba(150,190,225,.55)') {
  const blob = (dy, f) => { c.fillStyle = f; c.beginPath(); for (const [a, b, r] of [[-90, 0, 42], [-45, -34, 56], [18, -52, 68], [76, -18, 52], [122, 4, 34]]) { c.moveTo(x + a * s + r * s, y + (b + dy) * s); c.arc(x + a * s, y + (b + dy) * s, r * s, 0, 7); } c.rect(x - 90 * s, y + (dy - 6) * s, 212 * s, 44 * s); c.fill(); };
  c.save(); c.beginPath(); c.rect(x - 200 * s, y - 200 * s, 420 * s, 234 * s); c.clip(); blob(8, sh); blob(-7, col); c.restore();
}
function sky(c, x, y, w, h, m, big) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = grad(c, 0, y, 0, y + h, ...m.sky); c.fillRect(x, y, w, h);
  if (m === T.night) { for (let i = 0; i < (big ? 160 : 34); i++) { c.fillStyle = `rgba(255,255,230,${0.3 + rnd(i) * 0.7})`; c.beginPath(); c.arc(x + rnd(i + 50) * w, y + rnd(i + 99) * h * 0.8, 1 + rnd(i + 7) * 2, 0, 7); c.fill(); } }
  else if (!big) { const warm = m === T.evening; cloud(c, x + w * 0.3, y + h * 0.4, w / 620, warm ? '#ffd9c2' : '#fff', warm ? '#d98a92' : undefined); cloud(c, x + w * 0.85, y + h * 0.7, w / 800, warm ? '#ffd9c2' : '#fff', warm ? '#d98a92' : undefined); }
  c.restore();
}
const star8 = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = i % 2 ? r * 0.765 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); };

function room(c, m, horizon) {
  c.fillStyle = grad(c, 0, 0, 0, horizon, ...m.wall); c.fillRect(0, 0, W, horizon);
  c.globalAlpha = 0.16; c.strokeStyle = '#fff'; c.lineWidth = 3;
  for (let y = 60; y < horizon; y += 120) for (let x = (y / 120 | 0) % 2 ? 60 : 0; x < W + 60; x += 120) { star8(c, x, y, 22); c.stroke(); }
  c.globalAlpha = 1;
  c.fillStyle = grad(c, 0, horizon, 0, H, ...m.floor); c.fillRect(0, horizon, W, H - horizon);
  c.strokeStyle = 'rgba(60,25,30,.22)'; c.lineWidth = 3;
  for (let i = -8; i <= 8; i++) { c.beginPath(); c.moveTo(W / 2 + i * 150, horizon); c.lineTo(W / 2 + i * 260, H); c.stroke(); }
  R(c, -10, horizon - 26, W + 20, 26, '#fff4e2', 0, 3.5);
}
function windowBox(c, m, x, y, w, h, curtain) {
  R(c, x - 18, y - 18, w + 36, h + 36, '#fff8ec', 8);
  sky(c, x, y, w, h, m); R(c, x, y, w, h, null, 0, 4);
  c.fillStyle = '#fff8ec'; c.fillRect(x + w / 2 - 7, y, 14, h); c.fillRect(x, y + h * 0.42, w, 12);
  R(c, x - 34, y + h + 14, w + 68, 22, '#fff8ec', 5);
  c.fillStyle = curtain;
  for (const s of [-1, 1]) {
    const ox = s < 0 ? x - 46 : x + w + 46, d = -s;
    c.beginPath(); c.moveTo(ox, y - 40); c.lineTo(ox + d * 128, y - 40); c.bezierCurveTo(ox + d * 118, y + h * 0.4, ox + d * 74, y + h * 0.55, ox + d * 44, y + h * 0.66); c.quadraticCurveTo(ox + d * 82, y + h * 0.9, ox + d * 88, y + h + 60); c.lineTo(ox, y + h + 60); c.closePath(); c.fillStyle = curtain; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    c.strokeStyle = 'rgba(80,20,50,.25)'; for (const f of [30, 62, 94]) { c.beginPath(); c.moveTo(ox + d * f, y - 34); c.quadraticCurveTo(ox + d * f * 0.9, y + h * 0.4, ox + d * (20 + f * 0.2), y + h * 0.64); c.stroke(); }
  }
  R(c, x - 70, y - 54, w + 140, 15, '#9a6a44', 7);
}
function beam(c, m, x, y, w, h) { c.fillStyle = m.beam; for (const [a, b] of [[0, 0.47], [0.53, 1]]) { c.beginPath(); c.moveTo(x + w * a, y); c.lineTo(x + w * b, y); c.lineTo(x + w * b + 330, y + h); c.lineTo(x + w * a + 250, y + h); c.closePath(); c.fill(); } }
function plant(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = 3.5; c.strokeStyle = INK;
  for (let i = 0; i < 9; i++) { c.save(); c.translate(0, -70); c.rotate(-1.35 + i * 0.34); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-26, -90, 0, -165 - (i % 3) * 22); c.quadraticCurveTo(28, -84, 0, 0); c.fillStyle = i % 2 ? '#4f9d68' : '#6cbb75'; c.fill(); c.stroke(); c.restore(); }
  c.beginPath(); c.moveTo(-46, -84); c.lineTo(46, -84); c.lineTo(34, 0); c.lineTo(-34, 0); c.closePath(); c.fillStyle = '#d96f4a'; c.fill(); c.stroke(); R(c, -52, -96, 104, 20, '#e88a62', 5, 3.5); c.restore();
}
function frameArt(c, x, y, w, h, col) { R(c, x, y, w, h, '#b7823f', 5); R(c, x + 14, y + 14, w - 28, h - 28, '#fdf6e4', 2, 2.5); const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) * 0.31; c.fillStyle = col; star8(c, cx, cy, r); c.fill(); c.fillStyle = '#fdf6e4'; star8(c, cx, cy, r * 0.62); c.fill(); c.fillStyle = '#d9a441'; star8(c, cx, cy, r * 0.36); c.fill(); }

const PAINT = {
  living(c, m) {
    room(c, m, 770); windowBox(c, m, 170, 170, 400, 330, '#e08a6d');
    frameArt(c, 770, 190, 170, 200, '#2f7f86'); frameArt(c, 965, 230, 120, 140, '#a8506d');
    // bibliothèque
    R(c, 1520, 150, 300, 640, '#8a5a3c', 6); const cols = ['#d95d4e', '#3f8f8b', '#e9b24c', '#5570a8', '#8f5a93', '#6ca06a'];
    for (let r = 0; r < 4; r++) { const y = 170 + r * 152; R(c, 1538, y, 264, 134, '#5f3a2a', 2, 3); let x = 1546, i = 0; while (x < 1770 - (r === 1 ? 90 : 0)) { const w = 18 + rnd(r * 20 + i) * 18, h = 78 + rnd(r * 31 + i + 5) * 40; R(c, x, y + 131 - h, w, h, cols[(r * 3 + i) % 6], 2, 2.5); x += w + 1; i++; } if (r === 1) { c.fillStyle = '#f3d28a'; star8(c, 1766, y + 92, 32); c.fill(); c.stroke(); } }
    // canapé
    R(c, 690, 520, 520, 210, '#5f9ea0', 44); R(c, 655, 590, 92, 200, '#5593a0', 34); R(c, 1153, 590, 92, 200, '#5593a0', 34);
    R(c, 740, 650, 212, 100, '#7dbcb8', 22); R(c, 948, 650, 212, 100, '#7dbcb8', 22); R(c, 700, 736, 500, 48, '#4c8290', 10);
    c.save(); c.translate(810, 625); c.rotate(-0.2); R(c, -48, -46, 96, 92, '#f1b24e', 18); c.restore();
    c.save(); c.translate(1100, 628); c.rotate(0.22); R(c, -44, -44, 88, 88, '#e4746b', 18); c.restore();
    // guéridon du vase
    R(c, 1310, 688, 150, 20, '#a86f45', 8); R(c, 1376, 708, 18, 130, '#8a5836', 2); R(c, 1334, 834, 102, 14, '#8a5836', 7);
    // tapis
    c.beginPath(); c.ellipse(930, 945, 640, 98, 0, 0, 7); c.fillStyle = '#b84a55'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.ellipse(930, 945, 575, 80, 0, 0, 7); c.strokeStyle = '#f4d08a'; c.lineWidth = 7; c.stroke();
    c.save(); c.translate(930, 945); c.scale(1, 0.16); c.fillStyle = '#f4d08a'; star8(c, 0, 0, 300); c.fill(); c.fillStyle = '#8f3447'; star8(c, 0, 0, 220); c.fill(); c.restore();
    plant(c, 90, 860, 1.15); beam(c, m, 170, 520, 400, 560);
  },
  bedroom(c, m) {
    room(c, m, 760); windowBox(c, m, 1010, 160, 420, 340, '#6f6fb5'); frameArt(c, 240, 190, 150, 170, '#7a6fc0');
    // lit
    R(c, 470, 440, 40, 420, '#7d5540', 10); R(c, 500, 610, 560, 190, '#e9ecfb', 26); R(c, 510, 560, 170, 96, '#fff', 34);
    c.beginPath(); c.moveTo(640, 640); c.quadraticCurveTo(850, 596, 1064, 640); c.lineTo(1064, 806); c.lineTo(620, 806); c.quadraticCurveTo(604, 710, 640, 640); c.fillStyle = '#4f64b8'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    for (let i = 0; i < 9; i++) { c.fillStyle = '#f2d27a'; star8(c, 690 + (i % 5) * 80, 680 + (i % 3) * 42, 11); c.fill(); }
    R(c, 1050, 540, 34, 320, '#7d5540', 10); R(c, 500, 800, 560, 32, '#7d5540', 6);
    // bureau et lampe
    R(c, 1500, 640, 330, 24, '#a06d4c', 6); R(c, 1520, 664, 20, 200, '#855539', 3); R(c, 1790, 664, 20, 200, '#855539', 3); R(c, 1560, 600, 90, 18, '#d95d4e', 3); R(c, 1566, 582, 80, 18, '#3f8f8b', 3); R(c, 1555, 622, 100, 18, '#e9b24c', 3);
    const g = c.createRadialGradient(1745, 520, 10, 1745, 520, 460); g.addColorStop(0, 'rgba(255,214,130,.62)'); g.addColorStop(1, 'rgba(255,214,130,0)'); c.fillStyle = g; c.fillRect(1280, 60, 640, 920);
    R(c, 1739, 545, 12, 92, '#7a6a5a', 2, 3); c.beginPath(); c.moveTo(1712, 480); c.lineTo(1778, 480); c.lineTo(1806, 552); c.lineTo(1684, 552); c.closePath(); c.fillStyle = '#ffe3a1'; c.fill(); c.stroke();
    R(c, 130, 540, 220, 300, '#8b6550', 6); for (let i = 0; i < 3; i++) { R(c, 146, 556 + i * 94, 188, 82, '#a67d63', 5, 3); c.fillStyle = '#f0cf85'; c.beginPath(); c.arc(240, 597 + i * 94, 7, 0, 7); c.fill(); }
    c.beginPath(); c.ellipse(930, 950, 560, 84, 0, 0, 7); c.fillStyle = '#7a6cb8'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.ellipse(930, 950, 500, 66, 0, 0, 7); c.strokeStyle = '#c9bff0'; c.lineWidth = 6; c.stroke();
  },
  kitchen(c, m) {
    room(c, m, 780); windowBox(c, m, 760, 170, 360, 260, '#79b58a');
    for (const x of [110, 330, 1230, 1450]) { R(c, x, 120, 210, 240, '#f6b26b', 8); R(c, x + 18, 138, 174, 204, '#fbc98d', 5, 3); c.fillStyle = INK; c.fillRect(x + 172, 230, 8, 42); }
    R(c, 60, 560, 1560, 30, '#efe6da', 6); for (let i = 0; i < 6; i++) { R(c, 74 + i * 256, 590, 252, 230, '#5fa39b', 6); R(c, 94 + i * 256, 610, 212, 190, '#78bdb2', 5, 3); }
    R(c, 1660, 250, 220, 580, '#dfe8ee', 18); R(c, 1660, 250, 220, 200, '#eef4f8', 18); c.fillStyle = INK; c.fillRect(1684, 330, 9, 80); c.fillRect(1684, 490, 9, 120);
    R(c, 350, 490, 120, 70, '#d95d4e', 14); R(c, 335, 480, 150, 14, '#b84a40', 6); plant(c, 1180, 560, 0.55);
    R(c, 480, 850, 960, 34, '#b57a4c', 14); R(c, 560, 884, 30, 180, '#93603a', 4); R(c, 1330, 884, 30, 180, '#93603a', 4); beam(c, m, 760, 450, 360, 600);
  },
  park(c, m) {
    sky(c, 0, 0, W, 760, m, true); for (const [x, y, s] of [[330, 260, 1.3], [980, 180, 1], [1580, 320, 1.5]]) cloud(c, x, y, s, m === T.evening ? '#ffd9c2' : '#fff', m === T.evening ? '#d98a92' : undefined);
    c.fillStyle = '#9ccbb4'; c.beginPath(); c.moveTo(0, 640); for (let x = 0; x <= W; x += 160) c.quadraticCurveTo(x + 80, 520 + rnd(x) * 90, x + 160, 630); c.lineTo(W, 800); c.lineTo(0, 800); c.fill();
    c.fillStyle = grad(c, 0, 700, 0, H, '#86c96a', '#5aa354'); c.fillRect(0, 700, W, 380);
    c.fillStyle = '#ecd6a4'; c.beginPath(); c.moveTo(820, 700); c.quadraticCurveTo(1000, 860, 560, H); c.lineTo(1500, H); c.quadraticCurveTo(1240, 840, 930, 700); c.fill();
    for (const [x, y, s] of [[230, 830, 1.2], [1660, 840, 1.35], [1300, 740, 0.7]]) { c.save(); c.translate(x, y); c.scale(s, s); R(c, -24, -250, 48, 250, '#8c5c3e', 8); c.beginPath(); for (const [a, b, r] of [[-90, -290, 90], [0, -370, 120], [95, -290, 92], [0, -270, 110]]) { c.moveTo(a + r, b); c.arc(a, b, r, 0, 7); } c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#4fa362'; c.fill(); c.fillStyle = 'rgba(190,235,130,.55)'; for (const [a, b, r] of [[-40, -410, 52], [-110, -310, 34], [60, -340, 38]]) { c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); } c.restore(); }
    for (let i = 0; i < 90; i++) { c.fillStyle = ['#fff', '#ffd45e', '#f58fa8'][i % 3]; const x = rnd(i) * W, y = 790 + rnd(i + 200) * 280; if (x > 560 && x < 1450) continue; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
  },
  sky(c, m) {
    sky(c, 0, 0, W, H, m, true); const ev = m === T.evening;
    const g = c.createRadialGradient(1500, 240, 20, 1500, 240, 640); g.addColorStop(0, 'rgba(255,250,215,.95)'); g.addColorStop(0.14, 'rgba(255,240,180,.55)'); g.addColorStop(1, 'rgba(255,240,180,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    // ville à l'horizon
    c.fillStyle = ev ? '#7d4f82' : '#a9d3e4'; for (let i = 0; i < 26; i++) { const x = i * 78, h = 60 + rnd(i) * 130; c.fillRect(x, 960 - h, 80, h + 200); }
    c.beginPath(); c.arc(1240, 860, 105, Math.PI, 0); c.fill(); c.fillRect(1135, 858, 210, 200); c.fillRect(1385, 660, 34, 400); c.beginPath(); c.moveTo(1378, 660); c.lineTo(1402, 590); c.lineTo(1426, 660); c.fill(); c.fillRect(1372, 740, 60, 14);
    c.fillStyle = ev ? '#4d3560' : '#6cbf86'; c.beginPath(); c.moveTo(0, 1000); c.quadraticCurveTo(480, 900, 960, 985); c.quadraticCurveTo(1440, 1060, W, 950); c.lineTo(W, H); c.lineTo(0, H); c.fill();
  },
  pattern(c) {
    c.fillStyle = grad(c, 0, 0, W, H, '#17464f', '#1d5f63', '#163c50'); c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(236,200,120,.17)'; c.lineWidth = 3;
    for (let y = 0; y <= H + 90; y += 180) for (let x = 0; x <= W + 90; x += 180) { star8(c, x, y, 90); c.stroke(); star8(c, x, y, 48); c.stroke(); star8(c, x + 90, y + 90, 38); c.stroke(); }
    const g = c.createRadialGradient(960, 520, 100, 960, 520, 1050); g.addColorStop(0, 'rgba(20,70,78,.92)'); g.addColorStop(0.55, 'rgba(20,70,78,.55)'); g.addColorStop(1, 'rgba(8,28,40,.6)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  },
};
export const theme = (t) => T[t] ?? T.day;
export function paintBackground(c, bg, time) { c.lineJoin = 'round'; PAINT[bg](c, theme(time)); }

const WIN = { living: [170, 170, 400, 330], bedroom: [1010, 160, 420, 340] };
export function liveBackground(c, sc, t) {
  if (sc.bg === 'sky') { const ev = sc.time === 'evening'; for (const [x, y, s, v] of [[260, 300, 1.5, 16], [1080, 210, 1.1, 10], [1700, 520, 1.8, 22], [700, 610, 1.2, 14]]) cloud(c, ((x + t * v + 300) % 2520) - 300, y, s, ev ? '#ffd9c2' : '#fff', ev ? '#d98a92' : undefined); }
  if (sc.ambience === 'rain' && WIN[sc.bg]) {
    const [x, y, w, h] = WIN[sc.bg]; c.save(); c.beginPath(); c.rect(x + 84, y, w - 168, h); c.clip(); c.strokeStyle = 'rgba(200,220,255,.6)'; c.lineWidth = 2.5; c.beginPath();
    for (let i = 0; i < 46; i++) { const px = x + rnd(i) * w, py = y + ((rnd(i + 70) + t * (1.5 + rnd(i + 9))) % 1.2) * h; c.moveTo(px, py); c.lineTo(px - 5, py + 26); } c.stroke(); c.restore();
  }
  if (sc.bg === 'living' && sc.time !== 'night') for (let i = 0; i < 26; i++) { const p = (rnd(i + 5) + t * 0.025) % 1; c.fillStyle = `rgba(255,250,215,${0.5 * Math.sin(p * Math.PI)})`; c.beginPath(); c.arc(330 + rnd(i) * 520 + Math.sin(t * 0.5 + i) * 16, 980 - p * 520, 2 + rnd(i + 40) * 3, 0, 7); c.fill(); }
}

export function vase(c, p, u) {
  c.save(); c.translate(p.x, p.y); c.lineWidth = 3.6; c.strokeStyle = INK; c.lineJoin = 'round';
  const body = () => { c.beginPath(); c.moveTo(-17, -112); c.lineTo(17, -112); c.bezierCurveTo(12, -84, 46, -78, 42, -44); c.bezierCurveTo(40, -18, 22, -8, 20, 0); c.lineTo(-20, 0); c.bezierCurveTo(-22, -8, -40, -18, -42, -44); c.bezierCurveTo(-46, -78, -12, -84, -17, -112); c.closePath(); };
  const deco = () => { c.save(); body(); c.clip(); c.fillStyle = '#3b78c4'; c.fillRect(-60, -112, 120, 200); c.fillStyle = '#fff4dc'; c.fillRect(-60, -66, 120, 34); c.fillStyle = '#e0a63a'; for (let i = -2; i < 3; i++) { star8(c, i * 24, -49, 11); c.fill(); } c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(-32, -76, 9, 60); c.fillStyle = 'rgba(20,30,90,.28)'; c.fillRect(18, -112, 60, 120); c.restore(); body(); c.stroke(); };
  const flowers = () => { for (const [x, y, k] of [[-28, -186, '#f58fa8'], [2, -208, '#ffd45e'], [32, -180, '#f58fa8']]) { c.beginPath(); c.moveTo(0, -108); c.quadraticCurveTo(x * 0.2, -150, x, y); c.strokeStyle = '#4f9d68'; c.lineWidth = 5; c.stroke(); c.strokeStyle = INK; c.lineWidth = 2.6; for (let i = 0; i < 5; i++) { const a = i * 1.257; c.beginPath(); c.arc(x + Math.cos(a) * 11, y + Math.sin(a) * 11, 9, 0, 7); c.fillStyle = k; c.fill(); c.stroke(); } c.beginPath(); c.arc(x, y, 7, 0, 7); c.fillStyle = '#fff4dc'; c.fill(); } c.lineWidth = 3.6; };
  const shard = (i, x, y, rot) => { c.save(); c.translate(x, y); c.rotate(rot); c.beginPath(); const n = 3 + (i % 3); for (let j = 0; j < n; j++) { const a = j / n * 6.28, r = 13 + rnd(i * 7 + j) * 16; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = ['#3b78c4', '#fff4dc', '#2f5f9f', '#e0a63a'][i % 4]; c.fill(); c.lineWidth = 3; c.stroke(); c.restore(); };
  if (p.state === 'broken') for (let i = 0; i < 13; i++) shard(i, -90 + rnd(i) * 180, 170 + rnd(i + 20) * 42, rnd(i + 5) * 6);
  else if (p.state === 'breaking') { const g = Math.min(u, 1.1); for (let i = 0; i < 18; i++) { const a = rnd(i) * 6.28, v = 130 + rnd(i + 9) * 330; shard(i, Math.cos(a) * v * g, -50 + Math.sin(a) * v * g * 0.8 + 420 * g * g, a + g * 9); } }
  else { flowers(); deco(); if (p.state === 'repaired') { c.save(); body(); c.clip(); c.strokeStyle = '#ffd66b'; c.lineWidth = 4.5; for (const d of [[[-40, -70], [-10, -58], [4, -82], [30, -112]], [[-10, -58], [-2, -28], [24, -20], [44, -40]], [[-2, -28], [-18, 0]]]) { c.beginPath(); d.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); } c.restore(); } }
  c.restore();
}
