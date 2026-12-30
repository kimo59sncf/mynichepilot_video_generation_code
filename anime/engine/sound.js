// Bruitages entièrement synthétisés : aucun fichier externe, aucun droit à payer, aucun instrument.
// Même code dans Node et dans le navigateur.
import { FPS } from './timeline.js';

export const SR = 44100;
const TAU = Math.PI * 2;
const prng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; };
const make = (sec, f) => { const x = new Float32Array(Math.round(sec * SR)); for (let i = 0; i < x.length; i++) x[i] = f(i / SR, i); return x; };
const lp = (x, hz) => { const a = 1 - Math.exp(-TAU * hz / SR); let y = 0; for (let i = 0; i < x.length; i++) x[i] = y += a * (x[i] - y); return x; };
const hp = (x, hz) => { const l = lp(x.slice(), hz); for (let i = 0; i < x.length; i++) x[i] -= l[i]; return x; };

const SFX = {
  crash: () => { const r = prng(4), P = Array.from({ length: 26 }, () => [1800 + (r() + 1) * 3200, (r() + 1) * 0.28, 9 + (r() + 1) * 14, r()]); const n = hp(make(1.3, (t) => r() * Math.exp(-t * 13)), 1500); return make(1.3, (t, i) => 0.5 * n[i] + 0.09 * P.reduce((s, [f, d, k, a]) => s + (t > d ? a * Math.sin(TAU * f * t) * Math.exp(-(t - d) * k) : 0), 0)); },
  whoosh: () => { const r = prng(8); return lp(hp(make(0.6, (t) => 1.5 * r() * Math.sin(Math.PI * Math.min(1, t / 0.6)) ** 2), 400), 2600); },
  bounce: () => make(0.22, (t) => 0.55 * Math.sin(TAU * (150 * t - 160 * t * t)) * Math.exp(-t * 20)),
  steps: () => { const r = prng(2); return lp(make(0.75, (t) => { const u = t % 0.25; return (r() * 0.9 + Math.sin(TAU * 80 * u)) * Math.exp(-u * 38); }), 900); },
  heart: () => make(0.5, (t) => 0.75 * (Math.sin(TAU * 55 * t) * Math.exp(-t * 20) + (t > 0.2 ? 0.7 * Math.sin(TAU * 48 * (t - 0.2)) * Math.exp(-(t - 0.2) * 20) : 0))),
};
export const SOUNDS = Object.keys(SFX);

function birds(sec) { const r = prng(11), x = new Float32Array(Math.round(sec * SR)); let t = 0.4; while (t < sec) { const n = 2 + Math.floor((r() + 1) * 2), f = 2600 + (r() + 1) * 900; for (let k = 0; k < n; k++) { const s = Math.round((t + k * 0.13) * SR), L = Math.round(0.09 * SR); let ph = 0; for (let i = 0; i < L && s + i < x.length; i++) { const u = i / L; ph += TAU * (f + 900 * Math.sin(u * Math.PI)) / SR; x[s + i] += 0.028 * Math.sin(ph) * Math.sin(u * Math.PI); } } t += 1 + (r() + 1) * 1.4; } return x; }
function rain(sec) { const r = prng(21), a = lp(hp(make(sec, () => r()), 900), 5200); return a.map((v, i) => v * 0.075 * (1 + 0.15 * Math.sin(i / SR * 0.9))); }
function room(sec) { const r = prng(31); return lp(make(sec, () => r() * 0.05), 260); }
function clock(sec) { const x = room(sec), r = prng(41); for (let k = 0; k < sec; k++) for (let i = 0; i < 900; i++) { const j = Math.round(k * SR) + i; if (j < x.length) x[j] += 0.07 * Math.exp(-i / 120) * (Math.sin(i * (k % 2 ? 0.33 : 0.42)) + r() * 0.3); } return x; }
const AMB = { birds, rain, room, clock };
export const AMBIENCES = Object.keys(AMB);

// Chœur fredonné « mmm » de synthèse (harmoniques filtrées comme une bouche fermée).
function hum(sec) {
  const chords = [[146.8, 220, 293.7], [130.8, 196, 293.7], [116.5, 174.6, 293.7], [130.8, 196, 261.6]], bar = 2.6, x = new Float32Array(Math.round(sec * SR));
  for (let b = 0; b * bar < sec; b++) chords[b % 4].forEach((f, v) => { for (const det of [-0.7, 0.8]) { const s = Math.round(b * bar * SR), L = Math.round((bar + 0.7) * SR); let ph = b + v; for (let i = 0; i < L && s + i < x.length; i++) { const t = i / SR; ph += TAU * (f + det + f * 0.004 * Math.sin(TAU * 5 * t + v)) / SR; const e = Math.min(1, t / 0.6, (bar + 0.7 - t) / 0.7); let y = 0; for (let h = 1; h <= 6; h++) y += Math.sin(ph * h) * (Math.exp(-(((f * h - 260) / 170) ** 2)) + 0.18 / h); x[s + i] += y * e * 0.026; } } });
  return x;
}

// voix : { idDuPlan: échantillons } ; une voix absente est simplement passée.
export function mixSamples(c, voices) {
  const out = new Float32Array(Math.ceil((c.total + 0.05) * SR));
  const add = (x, at, g = 1, fade = 0) => { const o = Math.round(at * SR), F = fade * SR; for (let i = 0; i < x.length && o + i < out.length; i++) out[o + i] += x[i] * g * (F ? Math.min(1, i / F, (x.length - i) / F) : 1); };
  const lib = {};
  for (const sc of c.scenes) {
    if (AMB[sc.ambience]) add(AMB[sc.ambience](sc.dur), sc.start, 1, 0.5);
    if (sc.hum) add(hum(sc.dur), sc.start, 1, 0.8);
    for (const s of sc.shots) {
      for (const [n, at = 0, g = 1] of s.sfx ?? []) if (SFX[n]) add(lib[n] ??= SFX[n](), sc.start + s.start + at, 0.55 * g);
      const v = s.who && voices[s.id];
      if (v) {
        const at = sc.start + s.start + s.lead;
        add(v, at, 1.25);
        if (s.thought) for (const [d, g] of [[0.11, 0.35], [0.23, 0.2], [0.37, 0.1]]) add(v, at + d, g);
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]);
  return out;
}

// Ouverture de la bouche, une valeur 0..1 par image.
export function envelope(x) {
  const hop = SR / FPS, out = [];
  for (let i = 0; i < x.length; i += hop) {
    let s = 0; const a = Math.floor(i), e = Math.min(x.length, Math.floor(i + hop));
    for (let k = a; k < e; k++) s += x[k] * x[k];
    out.push(Math.sqrt(s / Math.max(1, e - a)));
  }
  const ref = [...out].sort((a, b) => a - b)[Math.floor(out.length * 0.92)] || 1;
  return out.map((v) => +Math.min(1, v < ref * 0.1 ? 0 : (v / ref) ** 0.8).toFixed(2));
}

export function wavBytes(x, rate = SR) {
  const b = new DataView(new ArrayBuffer(44 + x.length * 2)), txt = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  txt(0, 'RIFF'); b.setUint32(4, 36 + x.length * 2, true); txt(8, 'WAVEfmt '); b.setUint32(16, 16, true);
  b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true);
  b.setUint16(32, 2, true); b.setUint16(34, 16, true); txt(36, 'data'); b.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) b.setInt16(44 + i * 2, Math.max(-32767, Math.min(32767, Math.round(x[i] * 32767))), true);
  return new Uint8Array(b.buffer);
}
