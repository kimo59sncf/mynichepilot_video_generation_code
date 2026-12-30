// Adapte une voix à un personnage : hauteur et timbre changent, la durée reste. Méthode PSOLA, sans dépendance.
export function resample(x, from, to) {
  if (from === to) return x;
  const n = Math.floor(x.length * to / from), y = new Float32Array(n), k = from / to;
  for (let i = 0; i < n; i++) { const p = i * k, a = Math.floor(p), f = p - a; const p0 = x[a - 1] ?? 0, p1 = x[a] ?? 0, p2 = x[a + 1] ?? 0, p3 = x[a + 2] ?? 0; y[i] = p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0))); }
  return y;
}
function periods(x, sr, hop) {
  const lo = Math.floor(sr / 320), hi = Math.floor(sr / 65), win = hi * 2, out = [];
  for (let c = 0; c < x.length; c += hop) {
    const s = Math.max(0, Math.min(x.length - win - hi, c - hi)); let best = 0, lag = 0, e0 = 0; const at = (i) => x[i] ?? 0;
    for (let i = 0; i < win; i += 2) e0 += at(s + i) ** 2;
    if (e0 > 1e-3) { const r = []; for (let L = lo; L <= hi; L++) { let a = 0, e = 0; for (let i = 0; i < win; i += 2) { const q = at(s + i + L); a += at(s + i) * q; e += q * q; } r[L] = a / Math.sqrt(e0 * e + 1e-9); if (r[L] > best) best = r[L]; }
      if (best > 0.55) for (let L = lo + 1; L < hi; L++) if (r[L] > best * 0.9 && r[L] >= r[L - 1] && r[L] >= r[L + 1]) { lag = L; break; } }
    out.push(lag);
  }
  for (let i = 1; i < out.length - 1; i++) { const m = [out[i - 1], out[i], out[i + 1]].sort((a, b) => a - b)[1]; if (m && out[i] && Math.abs(out[i] - m) > m * 0.25) out[i] = m; }
  return out;
}
export function shift(x, sr, pitch, formant) {
  if (Math.abs(pitch - 1) < 0.01 && Math.abs(formant - 1) < 0.01) return x;
  const hop = Math.round(sr / 100), P = periods(x, sr, hop), rest = Math.round(sr / 200), marks = [];
  for (let m = 0; m < x.length;) {
    const lag = P[Math.min(P.length - 1, Math.floor(m / hop))]; let pos = m;
    if (lag) { let v = -Infinity; const w = Math.floor(lag * 0.2), last = marks.at(-1), a = last?.v ? m - w : m, b = last?.v ? m + w : m + lag; for (let i = Math.max(0, a); i < b && i < x.length; i++) if (x[i] > v) { v = x[i]; pos = i; } }
    marks.push({ pos, p: lag || rest, v: lag > 0 }); m = Math.max(m + 1, pos + (lag || rest));
  }
  const y = new Float32Array(x.length), g = new Float32Array(x.length); let k = 0;
  for (let t = marks[0]?.pos ?? 0; t < x.length;) {
    while (k + 1 < marks.length && Math.abs(marks[k + 1].pos - t) <= Math.abs(marks[k].pos - t)) k++;
    const { pos, p, v } = marks[k], half = Math.round(p / formant), src = v ? pos : Math.round(t);
    for (let i = -half; i <= half; i++) { const o = Math.round(t) + i; if (o < 0 || o >= y.length) continue; const w = 0.5 + 0.5 * Math.cos(Math.PI * i / half), q = src + i * formant, a = Math.floor(q), f = q - a; y[o] += w * ((x[a] ?? 0) * (1 - f) + (x[a + 1] ?? 0) * f); g[o] += w; }
    t += v ? p / pitch : p / formant;
  }
  for (let i = 0; i < y.length; i++) if (g[i] > 0.3) y[i] /= g[i];
  return y;
}
// Coupe les silences, retire le grondement et règle le niveau.
export function polish(x, sr, target = 0.115) {
  const a = Math.exp(-2 * Math.PI * 70 / sr), y = new Float32Array(x.length); let px = 0, py = 0;
  for (let i = 0; i < x.length; i++) { py = a * (py + x[i] - px); px = x[i]; y[i] = py; }
  const hop = Math.round(sr / 100), lev = []; for (let i = 0; i < y.length; i += hop) { let s = 0, n = 0; for (let j = i; j < Math.min(y.length, i + hop); j++, n++) s += y[j] ** 2; lev.push(Math.sqrt(s / n)); }
  const top = Math.max(...lev, 0); if (top < 1e-3) throw new Error('Aucun son utilisable.');
  const f = lev.findIndex((v) => v > top * 0.02), l = lev.findLastIndex((v) => v > top * 0.02), z = y.slice(Math.max(0, f - 2) * hop, (l + 4) * hop), loud = lev.filter((v) => v > top * 0.1);
  const k = target / Math.sqrt(loud.reduce((s, v) => s + v * v, 0) / loud.length); let pk = 0;
  for (let i = 0; i < z.length; i++) pk = Math.max(pk, Math.abs(z[i] *= k)); if (pk > 0.9) for (let i = 0; i < z.length; i++) z[i] = Math.tanh(z[i]);
  const ed = Math.min(z.length >> 1, Math.round(sr * 0.01)); for (let i = 0; i < ed; i++) { z[i] *= i / ed; z[z.length - 1 - i] *= i / ed; }
  return z;
}
