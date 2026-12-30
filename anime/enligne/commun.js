// Outils partagés par les studios en ligne : sauvegarde, voix, fabrication de la vidéo.
import { SR } from './engine/sound.js';
import { resample, polish } from './engine/timbre.js';

let tell = () => {}; export const status = (t) => tell(t); export const onStatus = (f) => { tell = f; };
export const json = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`Fichier introuvable : ${u}`); return r.json(); };
export const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const wait = (p, ms, m) => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error(m)), ms))]);
const store = wait(Promise.resolve(window.claude?.use?.('db') ?? null), 60000, 'La sauvegarde ne répond pas. Vérifiez votre connexion et rechargez la page.').then((db) => { if (!db) throw new Error('La sauvegarde n’est pas disponible ici. Ouvrez la page sur claude.ai, connecté à votre compte.'); return db; });
store.catch(() => {});
export const dbCall = async (f) => { try { return await wait(f(await store), 20000, 'La sauvegarde ne répond pas. Vérifiez votre connexion.'); } catch (e) { throw new Error(e.code === 'quota_exceeded' ? 'L’espace de sauvegarde est plein. Supprimez des enregistrements de voix.' : e.code ? `Sauvegarde impossible (${e.message}).` : e.message); } };

// ---- voix enregistrées : son compact (µ-law, 22 kHz) découpé en documents
const MU = 255, R = 22050, PART = 180000;
const pack = (x) => { let s = ''; for (const v of x) s += String.fromCharCode(Math.round((Math.sign(v) * Math.log1p(MU * Math.min(1, Math.abs(v))) / Math.log1p(MU) + 1) * 127.5)); return btoa(s); };
const unpack = (t) => Float32Array.from(atob(t), (c) => { const y = c.charCodeAt(0) / 127.5 - 1; return Math.sign(y) * (Math.expm1(Math.abs(y) * Math.log1p(MU)) / MU); });
const recs = {}; // par épisode : { plan: { v, parts, x } }
export async function recordings(base) {
  if (recs[base]) return recs[base];
  const q = await dbCall((db) => db.collection(`${base}/voix`).get()), out = {}; for (const d of q.docs) out[d.id] = { ...d.data() };
  return (recs[base] = out);
}
export async function recorded(base, shot, r) {
  if (r.x) return r.x; const parts = await Promise.all(Array.from({ length: r.parts }, (_, i) => dbCall((db) => db.doc(`${base}/voix/${shot}/morceaux/${r.v}-${i}`).get())));
  if (parts.some((p) => !p.exists)) throw new Error('Un enregistrement est incomplet. Refaites-le.');
  return (r.x = resample(unpack(parts.map((p) => p.data().t).join('')), R, SR));
}
export async function clearRec(base, shot, r) { for (let i = 0; i < r.parts; i++) await dbCall((db) => db.doc(`${base}/voix/${shot}/morceaux/${r.v}-${i}`).delete()); }
let ac; const audioCtx = () => (ac ??= new (window.AudioContext ?? window.webkitAudioContext)({ sampleRate: SR }));
export async function decode(buf) { const b = await audioCtx().decodeAudioData(buf), x = new Float32Array(b.length); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] += d[i] / b.numberOfChannels; } return resample(x, b.sampleRate, SR); }
export async function saveRec(base, shot, blob) {
  let x; try { x = await decode(await blob.arrayBuffer()); } catch { throw new Error('Ce fichier audio ne peut pas être lu par votre navigateur.'); }
  x = polish(x, SR); if (x.length > SR * 60) throw new Error('Enregistrement trop long : 60 secondes au maximum par réplique.');
  const all = await recordings(base), old = all[shot], t = pack(resample(x, SR, R)), v = Date.now().toString(36), parts = Math.ceil(t.length / PART);
  for (let i = 0; i < parts; i++) await dbCall((db) => db.doc(`${base}/voix/${shot}/morceaux/${v}-${i}`).set({ t: t.slice(i * PART, (i + 1) * PART) }));
  await dbCall((db) => db.doc(`${base}/voix/${shot}`).set({ v, parts })); all[shot] = { v, parts, x };
  if (old) await clearRec(base, shot, old).catch(() => {});
}

// ---- voix de synthèse et mémoire de l'appareil
const idb = new Promise((ok) => { try { const r = indexedDB.open('tarbiya-voix', 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
export const cache = async (k, v) => { const d = await idb; if (!d) return; return new Promise((ok) => { try { const t = d.transaction('v', v ? 'readwrite' : 'readonly').objectStore('v'), r = v ? t.put(v, k) : t.get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(); } catch { ok(); } }); };
export function caller(file, onMsg) {
  let w, n = 0; const jobs = new Map();
  return (data, tr = []) => new Promise((ok, ko) => {
    if (!w) { w = new Worker(new URL(file, import.meta.url), { type: 'module' }); w.onmessage = ({ data: d }) => { if (d.n === undefined) return onMsg?.(d); const j = jobs.get(d.n); jobs.delete(d.n); if (d.error) j.ko(new Error(d.error)); else j.ok(d.x); }; w.onerror = (e) => { e.preventDefault?.(); for (const j of jobs.values()) j.ko(new Error(e.message || 'Le calcul s’est arrêté.')); jobs.clear(); w.terminate(); w = null; }; }
    jobs.set(++n, { ok, ko }); w.postMessage({ n, ...data }, tr);
  });
}
export const speak = caller('./voix-worker.js', (d) => { if (d.load < 1) status(`Téléchargement de la voix arabe, la première fois : ${Math.floor(d.load * 100)} %`); });

// ---- vidéo : paint(ctx, i) dessine l'image i
export async function encode({ w, h, fps, total, sound, bitrate, j, paint }) {
  if (!window.VideoEncoder) throw new Error('Ce navigateur ne sait pas fabriquer de vidéo. Mettez-le à jour, ou utilisez Chrome sur un ordinateur.');
  w = Math.round(w / 2) * 2; h = Math.round(h / 2) * 2;
  const M = await import('./mediabunny.min.mjs'), vc = await M.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: w, height: h }), acodec = await M.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 1, sampleRate: SR });
  if (!vc || !acodec) throw new Error(`Ce navigateur ne sait pas encoder ${vc ? 'le son' : 'l’image'} d’une vidéo. Mettez-le à jour, ou utilisez Chrome sur un ordinateur.`);
  const cv = canvas(w, h), ctx = cv.getContext('2d', { alpha: false }), out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
  const V = new M.CanvasSource(cv, { codec: vc, bitrate, keyFrameInterval: 2 }), A = new M.AudioBufferSource({ codec: acodec, bitrate: 128e3 }); out.addVideoTrack(V, { frameRate: fps }); out.addAudioTrack(A); await out.start();
  Object.assign(j, { step: 'images', total }); let a = 0;
  for (let i = 0; i < total; i++) {
    paint(ctx, i); await V.add(i / fps, 1 / fps);
    if (a / SR <= i / fps && a < sound.length) { const part = sound.subarray(a, a + SR), b = new AudioBuffer({ length: part.length, sampleRate: SR, numberOfChannels: 1 }); b.copyToChannel(part, 0); await A.add(b); a += SR; }
    j.done = i + 1; if (i % 6 === 0) await new Promise((ok) => setTimeout(ok));
  }
  j.step = 'montage'; await out.finalize(); return new Blob([out.target.buffer], { type: 'video/mp4' });
}
export async function save(filename, data) {
  const d = await window.claude?.use?.('downloads'); if (!d) throw new Error('Le téléchargement n’est pas disponible ici. Ouvrez la page dans Safari ou Chrome.');
  try { await d.save({ filename, data }); } catch (e) { if (e.code !== 'declined') throw new Error(e.code === 'host_unavailable' ? 'L’application ne peut pas enregistrer le fichier. Ouvrez la page dans Safari ou Chrome.' : `Téléchargement impossible (${e.message}).`); }
}
export function ask(m) { return new Promise((ok) => { const d = document.createElement('dialog'), p = document.createElement('p'), r = document.createElement('form'); r.method = 'dialog'; r.className = 'row'; p.textContent = m; for (const [v, t] of [['non', 'Annuler'], ['oui', 'Supprimer']]) { const b = document.createElement('button'); b.value = v; b.textContent = t; if (v === 'oui') b.className = 'main'; r.append(b); } d.append(p, r); document.body.append(d); d.onclose = () => { d.remove(); ok(d.returnValue === 'oui'); }; d.showModal(); }); }

