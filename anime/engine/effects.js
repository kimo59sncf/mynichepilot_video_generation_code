const rnd = (i) => { const x = Math.sin(i * 78.233 + 1.7) * 43758.5453; return x - Math.floor(x); };
const radial = (c, W, H, r0, r1, a, b) => { const g = c.createRadialGradient(W / 2, H * 0.44, r0, W / 2, H * 0.44, r1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
// u : secondes depuis le début du plan
export function drawEffect(c, name, u, W, H) {
  const f = Math.floor(u * 12);
  if (name === 'focus' || name === 'impact') {
    c.fillStyle = name === 'focus' ? 'rgba(45,15,30,.82)' : 'rgba(255,255,255,.9)';
    for (let i = 0; i < 90; i++) { const a = (i + rnd(i + f * 13)) / 90 * 6.2832, r = W * 0.29 + rnd(i * 3 + f) * 330, w = 0.004 + rnd(i + 5 * f) * 0.011, X = W / 2, Y = H * 0.44; c.beginPath(); c.moveTo(X + Math.cos(a) * r, Y + Math.sin(a) * r * (W > H ? 0.72 : 1.5)); c.lineTo(X + Math.cos(a - w) * 2000, Y + Math.sin(a - w) * 2000); c.lineTo(X + Math.cos(a + w) * 2000, Y + Math.sin(a + w) * 2000); c.fill(); }
    if (name === 'impact' && u < 0.17) { c.fillStyle = `rgba(255,255,255,${1 - u / 0.17})`; c.fillRect(0, 0, W, H); }
  }
  if (name === 'speed') { for (let i = 0; i < 46; i++) { const y = rnd(i) * H, x = ((rnd(i + 30) * 2600 + f * 420) % (W + 980)) - 500, w = 260 + rnd(i + 9) * 520; c.fillStyle = `rgba(255,255,255,${0.3 + rnd(i + 2) * 0.5})`; c.fillRect(x, y, w, 2 + rnd(i + 8) * 6); } }
  if (name === 'flash' && u < 0.25) { c.fillStyle = `rgba(255,255,255,${0.85 * (1 - u / 0.25)})`; c.fillRect(0, 0, W, H); }
  if (name === 'dark') { const p = 0.5 + 0.5 * Math.max(0, Math.sin(u * 7.85)); c.fillStyle = radial(c, W, H, 330 - p * 40, 1080, 'rgba(25,20,70,.10)', 'rgba(14,8,40,.94)'); c.fillRect(0, 0, W, H); }
  if (name === 'sparkle') for (let i = 0; i < 20; i++) { const p = (rnd(i) + u * 0.45) % 1, x = rnd(i + 20) * W, y = rnd(i + 40) * H * 0.8, s = Math.sin(p * Math.PI) * (10 + rnd(i + 3) * 20); c.fillStyle = i % 3 ? 'rgba(255,246,190,.95)' : 'rgba(255,255,255,.95)'; c.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, r = k % 2 ? s * 0.16 : s; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); }
}
export const EFFECTS = ['focus', 'impact', 'speed', 'flash', 'dark', 'sparkle'];
