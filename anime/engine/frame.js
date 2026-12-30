// Une image du film. Identique dans la page (aperçu) et dans Node (rendu).
import { W, H, paintBackground, liveBackground, vase, theme } from './backgrounds.js';
import { drawCharacter, ball, headY, LOOKS } from './characters.js';
import { drawEffect } from './effects.js';
import { strip, FPS } from './timeline.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const FRAMES = ['wide', 'medium', 'close', 'extreme', 'two', 'prop'];
export const MOVES = ['push', 'pull', 'shake'];

// Le décor mesure toujours 1920x1080 ; seule la fenêtre de sortie change.
export const FORMATS = { '16x9': [1920, 1080], '9x16': [1080, 1920] };

export function createPainter(makeCanvas, format = '16x9') {
  const [w, h] = FORMATS[format], tall = h > w, base = h / H, vw = w / base;
  const cache = new Map();
  function background(bg, time, soft) {
    const key = `${bg}/${time}/${soft}`;
    if (!cache.has(key)) {
      if (cache.size > 8) cache.delete(cache.keys().next().value);
      const k = soft ? 0.2 : 1.6, cv = makeCanvas(Math.round(W * k), Math.round(H * k)), c = cv.getContext('2d');
      c.scale(k, k); paintBackground(c, bg, time); cache.set(key, cv);
    }
    return cache.get(key);
  }

  // En vertical, on resserre les personnages cadrés ensemble pour qu'ils tiennent dans l'image.
  function place(sc, s) {
    if (!tall || s.frame !== 'two') return sc.cast ?? {};
    const xs = [].concat(s.on ?? []).filter((i) => sc.cast?.[i]).map((i) => sc.cast[i].x), lo = Math.min(...xs), hi = Math.max(...xs);
    if (!(hi - lo > 270)) return sc.cast;
    const mid = (lo + hi) / 2, k = 270 / (hi - lo);
    return Object.fromEntries(Object.entries(sc.cast).map(([id, p]) => [id, { ...p, x: p.x >= lo && p.x <= hi ? mid + (p.x - mid) * k : p.x + Math.sign(mid - p.x) * (1 - k) * (hi - lo) / 2 }]));
  }
  const headAt = (sc, cast, id) => { const p = sc.cast?.[id], k = LOOKS[cast[id]?.look]; return p && k ? [p.x, p.y + headY(k) * (p.scale ?? 1)] : [W / 2, H / 2]; };

  function camera(sc, s, cast, u) {
    const k = ease(u / s.dur), f = s.frame ?? 'wide'; let x = W / 2, y = H / 2, z = 1;
    const on = [].concat(s.on ?? s.who ?? []).filter((i) => sc.cast?.[i]);
    if (f === 'prop' && s.at) { [x, y] = s.at; z = tall ? 1.35 : 2; }
    else if (tall && f === 'wide') {
      const here = s.cast ?? Object.keys(sc.cast ?? {}), xs = here.map((i) => sc.cast[i].x), lo = Math.min(...xs), hi = Math.max(...xs);
      if (s.ball) x = s.ball.from[0] + (s.ball.to[0] - s.ball.from[0]) * clamp(u / Math.max(0.3, s.dur - 0.15), 0, 1);
      else if (xs.length) x = hi - lo <= 400 ? (lo + hi) / 2 : s.who && sc.cast[s.who] ? sc.cast[s.who].x : lo + 170 + (hi - lo - 340) * k;
    }
    else if (on.length && f !== 'wide') {
      const h = on.map((i) => headAt(sc, cast, i));
      const kid = LOOKS[cast[on[0]].look]?.kid;
      x = h.reduce((a, p) => a + p[0], 0) / h.length; y = h.reduce((a, p) => a + p[1], 0) / h.length;
      if (f === 'two') { const dx = Math.max(...h.map((p) => p[0])) - Math.min(...h.map((p) => p[0])), dy = Math.max(...h.map((p) => p[1])) - Math.min(...h.map((p) => p[1])); z = clamp(Math.min((tall ? vw * 0.98 : 1080) / (dx + 170), 620 / (dy + 210)), tall ? 1 : 1.1, tall ? 1.5 : 2.1); y += 70; }
      else { z = (tall ? { medium: kid ? 1.55 : 1.3, close: 2, extreme: 2.9 } : { medium: kid ? 1.9 : 1.65, close: 2.9, extreme: 4.1 })[f] ?? 1; y += { medium: 90, close: 26, extreme: 14 }[f] ?? 0; }
    }
    if (s.move === 'push') z *= 1 + 0.1 * k; if (s.move === 'pull') z *= 1.12 - 0.12 * k;
    if (s.move === 'shake' && u < 0.7) { const a = (1 - u / 0.7) * 22 / z, n = Math.floor(u * FPS); x += Math.sin(n * 2.4) * a; y += Math.cos(n * 3.1) * a; z *= 1.04; }
    return { x: clamp(x, vw / 2 / z, W - vw / 2 / z), y: clamp(y, H / 2 / z, H - H / 2 / z), z };
  }

  const font = (c, w, px, fam = 'Cairo') => { c.font = `${w} ${px}px ${fam}`; };
  function wrap(c, text, max) { const out = []; let cur = ''; for (const w of text.split(/\s+/)) { const n = cur ? `${cur} ${w}` : w; if (cur && c.measureText(n).width > max) { out.push(cur); cur = w; } else cur = n; } if (cur) out.push(cur); return out; }
  function outlined(c, t, x, y, fill, edge, lw) { c.lineJoin = 'round'; c.lineWidth = lw; c.strokeStyle = edge; c.strokeText(t, x, y); c.fillStyle = fill; c.fillText(t, x, y); }

  function subtitle(c, s) {
    font(c, 700, tall ? 60 : 50); const lines = wrap(c, strip(s.text), tall ? 900 : 1480), lh = tall ? 88 : 72, y0 = (tall ? h * 0.8 : h - 62) - (lines.length - 1) * lh;
    lines.forEach((t, i) => outlined(c, s.thought ? `( ${t} )` : t, w / 2, y0 + i * lh, s.thought ? '#d6e6ff' : '#fff', 'rgba(35,16,40,.92)', 13));
  }

  // Écrit un texte centré autour de y, sur autant de lignes que nécessaire ; renvoie le bas du bloc.
  function block(c, text, y, weight, px, lh, fam, paint) {
    font(c, weight, px, fam); const L = wrap(c, text, w * (tall ? 0.86 : 0.76)), y0 = y - (L.length - 1) * lh / 2;
    L.forEach((t, i) => paint(t, w / 2, y0 + i * lh)); return y0 + (L.length - 1) * lh;
  }
  function card(c, ep, s, u) {
    const a = ease(u / 0.7), m = h / 2, k = tall ? 0.8 : 1; c.save(); c.globalAlpha = a; c.textAlign = 'center'; c.direction = 'rtl';
    const flat = (col) => (t, x, y) => { c.fillStyle = col; c.fillText(t, x, y); }, edge = (col, e, lw) => (t, x, y) => outlined(c, t, x, y, col, e, lw);
    if (s.card === 'title') {
      const y = block(c, 'التربية السليمة', m - 100 + (1 - a) * 40, 900, 150 * k, 190, 'Cairo', edge('#fff6d8', '#a5402f', 30 * k));
      c.globalAlpha = ease((u - 1.1) / 0.6); block(c, ep.title, y + 160, 700, 74, 100, 'Cairo', edge('#fff', '#2b4d74', 18));
    } else if (s.card === 'end') {
      block(c, 'سؤال للعائلة', m - 170, 700, 50, 70, 'Cairo', edge('#ffe2a6', '#4d2f55', 14)); block(c, s.text ?? '', m + 20, 900, 80, 120, 'Cairo', edge('#fff', '#4d2f55', 20));
      block(c, 'التربية السليمة', m + 300, 700, 44, 60, 'Cairo', edge('#ffe2a6', '#4d2f55', 12));
    } else if (s.card === 'quote') {
      block(c, s.intro ?? '', m - (tall ? 380 : 260), 700, 50, 70, 'Amiri', flat('#ecc878')); block(c, `«${s.text}»`, m + 20, 700, 82, 150, 'Amiri', flat('#fff9e8'));
      const y = m + (tall ? 420 : 260); c.globalAlpha = ease((u - 1.2) / 0.8); c.fillStyle = '#ecc878'; c.fillRect(w / 2 - 130, y, 260, 3); block(c, s.source, y + 72, 700, 44, 60, 'Amiri', flat('#ecc878'));
    } else if (s.card === 'parents') {
      block(c, 'للوالدين', m - 330, 700, 46, 60, 'Cairo', flat('#ecc878')); c.beginPath(); c.arc(w / 2, m - 170, 78, 0, 7); c.fillStyle = '#ecc878'; c.fill();
      block(c, ['', '١', '٢', '٣', '٤', '٥'][s.tip] ?? '', m - 138, 900, 92, 100, 'Cairo', flat('#17464f')); block(c, s.title ?? '', m + (tall ? 120 : 60), 900, 80, 120, 'Cairo', flat('#fff9e8'));
    }
    c.restore();
  }

  // t : secondes depuis le début de la scène ; envs : { idPlan: [0..1 par image] }
  return function drawFrame(c, ep, cast, scene, t, envs = {}, { subtitles = true } = {}) {
    let sc = scene; const s = sc.shots.findLast((x) => t >= x.start - 1e-6) ?? sc.shots[0], u = t - s.start;
    sc = { ...sc, cast: place(sc, s) };
    c.save(); c.textAlign = 'center'; c.direction = 'rtl';
    const cam = camera(sc, s, cast, u), soft = cam.z * base > 2.3 && !s.card;
    c.save(); c.translate(w / 2, h / 2); c.scale(cam.z * base, cam.z * base); c.translate(-cam.x, -cam.y);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(background(sc.bg, sc.time ?? 'day', soft), 0, 0, W, H); liveBackground(c, sc, t);
    const props = s.props ?? sc.props ?? [], here = s.cast ?? Object.keys(sc.cast ?? {});
    for (const p of props) if (p.type === 'vase') vase(c, p, u);
    const env = envs[s.id], fr = Math.floor(((t - s.start - s.lead) * 12)) * 2, talk = env && !s.thought && fr >= 0 ? env[fr] ?? 0 : 0;
    here.map((id) => [id, sc.cast[id]]).sort((a, b) => a[1].y - b[1].y).forEach(([id, p]) => {
      const me = s.who === id && !s.thought;
      drawCharacter(c, cast[id].look, { x: p.x, y: p.y, scale: p.scale, emo: s.emo?.[id] ?? 'neutral', pose: s.pose?.[id] ?? 'idle', look: s.look?.[id] ?? p.look ?? 0, talk: me ? talk : 0, speaking: me && u >= s.lead && u < s.lead + s.voice, t, seed: Object.keys(cast).indexOf(id) });
    });
    if (s.ball) { const b = s.ball, k = clamp(u / Math.max(0.3, s.dur - 0.15), 0, 1); ball(c, b.from[0] + (b.to[0] - b.from[0]) * k, b.from[1] + (b.to[1] - b.from[1]) * k - Math.sin(k * Math.PI) * (b.arc ?? 0), 32, k * 14); }
    c.restore();
    const tint = theme(sc.time).tint; if (tint && sc.bg !== 'pattern' && !s.card) { c.fillStyle = tint; c.fillRect(0, 0, w, h); }
    for (const f of s.fx ?? []) drawEffect(c, f, u, w, h);
    if (s.card) card(c, ep, s, u);
    if (subtitles && s.who && u >= s.lead && u < s.dur - 0.08) subtitle(c, s);
    const fade = Math.min(ease(t / 0.45), ease((sc.dur - t) / 0.45)); if (fade < 1) { c.fillStyle = `rgba(16,10,28,${1 - fade})`; c.fillRect(0, 0, w, h); }
    c.restore();
  };
}
export { W, H };
