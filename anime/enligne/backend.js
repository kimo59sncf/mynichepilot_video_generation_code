// Studio en ligne : tout se calcule dans le navigateur, les épisodes sont gardés dans la base privée de la page.
import { BACKGROUNDS, FPS, compile, validate } from './engine/timeline.js';
import { AMBIENCES, SOUNDS, SR, envelope, wavBytes } from './engine/sound.js';
import { resample, polish } from './engine/timbre.js';
import { createPainter, FORMATS } from './engine/frame.js';
import { hash, lineKey } from './cle.js';

export const online = true;
let status = () => {}; export const onStatus = (f) => { status = f; };
const json = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`Fichier introuvable : ${u}`); return r.json(); };
const boot = (async () => ({ cast: await json('./cast.json'), pilot: await json('./pilote.json'), ready: new Set(await json('./voix/pretes/liste.json')) }))();
const wait = (p, ms, m) => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error(m)), ms))]);
const store = wait(Promise.resolve(window.claude?.use?.('db') ?? null), 60000, 'La sauvegarde ne répond pas. Vérifiez votre connexion et rechargez la page.').then((db) => { if (!db) throw new Error('La sauvegarde n’est pas disponible ici. Ouvrez la page sur claude.ai, connecté à votre compte.'); return db; });
store.catch(() => {});
const dbCall = async (f) => { try { return await wait(f(await store), 20000, 'La sauvegarde ne répond pas. Vérifiez votre connexion.'); } catch (e) { throw new Error(e.code === 'quota_exceeded' ? 'L’espace de sauvegarde est plein. Supprimez des enregistrements de voix.' : e.code ? `Sauvegarde impossible (${e.message}).` : e.message); } };

// ---- épisodes
async function read(id) { const s = await dbCall((db) => db.doc(`episodes/${id}`).get()); if (s.exists) return structuredClone(s.data()); if (id === 'pilote') return structuredClone((await boot).pilot); throw new Error('Cet épisode n’existe plus.'); }
const write = (id, ep) => dbCall((db) => db.doc(`episodes/${id}`).set({ ...ep, id }));

// ---- voix enregistrées : son compact (µ-law, 22 kHz) découpé en documents
const MU = 255, R = 22050, PART = 180000;
const pack = (x) => { let s = ''; for (const v of x) s += String.fromCharCode(Math.round((Math.sign(v) * Math.log1p(MU * Math.min(1, Math.abs(v))) / Math.log1p(MU) + 1) * 127.5)); return btoa(s); };
const unpack = (t) => Float32Array.from(atob(t), (c) => { const y = c.charCodeAt(0) / 127.5 - 1; return Math.sign(y) * (Math.expm1(Math.abs(y) * Math.log1p(MU)) / MU); });
const recs = {}; // par épisode : { plan: { v, parts, x } }
async function recordings(id) {
  if (recs[id]) return recs[id];
  const q = await dbCall((db) => db.collection(`episodes/${id}/voix`).get()), out = {}; for (const d of q.docs) out[d.id] = { ...d.data() };
  return (recs[id] = out);
}
async function recorded(id, shot, r) {
  if (r.x) return r.x; const parts = await Promise.all(Array.from({ length: r.parts }, (_, i) => dbCall((db) => db.doc(`episodes/${id}/voix/${shot}/morceaux/${r.v}-${i}`).get())));
  if (parts.some((p) => !p.exists)) throw new Error('Un enregistrement est incomplet. Refaites-le.');
  return (r.x = resample(unpack(parts.map((p) => p.data().t).join('')), R, SR));
}
async function clearRec(id, shot, r) { for (let i = 0; i < r.parts; i++) await dbCall((db) => db.doc(`episodes/${id}/voix/${shot}/morceaux/${r.v}-${i}`).delete()); }
let ac; const audioCtx = () => (ac ??= new (window.AudioContext ?? window.webkitAudioContext)({ sampleRate: SR }));
async function decode(buf) { const b = await audioCtx().decodeAudioData(buf), x = new Float32Array(b.length); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] += d[i] / b.numberOfChannels; } return resample(x, b.sampleRate, SR); }
async function saveRec(id, shot, blob) {
  let x; try { x = await decode(await blob.arrayBuffer()); } catch { throw new Error('Ce fichier audio ne peut pas être lu par votre navigateur.'); }
  x = polish(x, SR); if (x.length > SR * 60) throw new Error('Enregistrement trop long : 60 secondes au maximum par réplique.');
  const all = await recordings(id), old = all[shot], t = pack(resample(x, SR, R)), v = Date.now().toString(36), parts = Math.ceil(t.length / PART);
  for (let i = 0; i < parts; i++) await dbCall((db) => db.doc(`episodes/${id}/voix/${shot}/morceaux/${v}-${i}`).set({ t: t.slice(i * PART, (i + 1) * PART) }));
  await dbCall((db) => db.doc(`episodes/${id}/voix/${shot}`).set({ v, parts })); all[shot] = { v, parts, x };
  if (old) await clearRec(id, shot, old).catch(() => {});
}

// ---- voix de synthèse : prête, déjà calculée sur cet appareil, ou calculée maintenant
const idb = new Promise((ok) => { try { const r = indexedDB.open('tarbiya-voix', 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
const cache = async (k, v) => { const d = await idb; if (!d) return; return new Promise((ok) => { try { const t = d.transaction('v', v ? 'readwrite' : 'readonly').objectStore('v'), r = v ? t.put(v, k) : t.get(k); r.onsuccess = () => ok(r.result); r.onerror = () => ok(); } catch { ok(); } }); };
function caller(file, onMsg) {
  let w, n = 0; const jobs = new Map();
  return (data, tr = []) => new Promise((ok, ko) => {
    if (!w) { w = new Worker(new URL(file, import.meta.url), { type: 'module' }); w.onmessage = ({ data: d }) => { if (d.n === undefined) return onMsg?.(d); const j = jobs.get(d.n); jobs.delete(d.n); if (d.error) j.ko(new Error(d.error)); else j.ok(d.x); }; w.onerror = (e) => { e.preventDefault?.(); for (const j of jobs.values()) j.ko(new Error(e.message || 'Le calcul s’est arrêté.')); jobs.clear(); w.terminate(); w = null; }; }
    jobs.set(++n, { ok, ko }); w.postMessage({ n, ...data }, tr);
  });
}
const speak = caller('./voix-worker.js', (d) => { if (d.load < 1) status(`Téléchargement de la voix arabe, la première fois : ${Math.floor(d.load * 100)} %`); });
const mixer = caller('./son-worker.js');
const mem = new Map();
function line(s, cast) {
  const k = lineKey(s); if (mem.has(k)) return mem.get(k);
  const p = (async () => {
    const { ready } = await boot; if (ready.has(k)) return decode(await (await fetch(`./voix/pretes/${k}.mp3`)).arrayBuffer());
    const c = await cache(k); if (c) return c;
    const v = cast[s.who].voice, x = await speak({ text: s.text, v, speed: v.speed * (s.speed ?? 1) }); cache(k, x); return x;
  })(); mem.set(k, p); p.catch(() => mem.delete(k)); return p;
}
export let voiceError = null;
const prepared = {}; // dernier état par épisode : { key, c, voices, envs, url }
async function prepare(id) {
  const ep = await read(id), { cast } = await boot, bad = validate(ep, cast); if (bad.length) throw new Error(bad.join('\n'));
  const rs = await recordings(id), shots = ep.scenes.flatMap((s) => s.shots).filter((s) => s.who), voices = {}; let done = 0, err = null;
  await Promise.all(shots.map(async (s) => { try { voices[s.id] = rs[s.id] ? await recorded(id, s.id, rs[s.id]) : await line(s, cast); } catch (e) { err ??= e; } status(`Voix : ${++done} sur ${shots.length}`); }));
  voiceError = err; const missing = shots.filter((s) => !voices[s.id]).length;
  const c = compile(ep, Object.fromEntries(Object.entries(voices).map(([k, x]) => [k, x.length / SR]))), key = hash(JSON.stringify([c, shots.map((s) => rs[s.id]?.v ?? (voices[s.id] ? lineKey(s) : 0))])), old = prepared[id];
  if (old?.key !== key) {
    status('Mélange du son…'); const x = await mixer({ c, voices }); if (old) URL.revokeObjectURL(old.url);
    prepared[id] = { key, c, cast, x, envs: Object.fromEntries(Object.entries(voices).map(([k, v]) => [k, envelope(v)])), url: URL.createObjectURL(new Blob([wavBytes(x)], { type: 'audio/wav' })) };
  }
  return { ...prepared[id], recorded: shots.filter((s) => rs[s.id]).map((s) => s.id), warning: missing ? `${missing} réplique(s) sans voix pour l’instant : ${err.message} Vous pouvez enregistrer votre voix à la place.` : null };
}
export const mixUrl = (id) => prepared[id].url;

// ---- film
const film = {};
async function render(id, format, size) {
  const j = (film[id] = { running: true, step: 'voix', done: 0, total: 1 });
  try {
    if (!window.VideoEncoder) throw new Error('Ce navigateur ne sait pas fabriquer de vidéo. Mettez-le à jour, ou utilisez Chrome sur un ordinateur.');
    const p = await prepare(id), M = await import('./mediabunny.min.mjs'), [W, H] = FORMATS[format], k = size / 1080, w = Math.round(W * k / 2) * 2, h = Math.round(H * k / 2) * 2;
    const vc = await M.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: w, height: h }), acodec = await M.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 1, sampleRate: SR });
    if (!vc || !acodec) throw new Error(`Ce navigateur ne sait pas encoder ${vc ? 'le son' : 'l’image'} d’une vidéo. Mettez-le à jour, ou utilisez Chrome sur un ordinateur.`);
    const cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), ctx = cv.getContext('2d', { alpha: false }), draw = createPainter((a, b) => Object.assign(document.createElement('canvas'), { width: a, height: b }), format);
    const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
    const V = new M.CanvasSource(cv, { codec: vc, bitrate: size === 1080 ? 5e6 : 2.5e6, keyFrameInterval: 2 }), A = new M.AudioBufferSource({ codec: acodec, bitrate: 128e3 });
    out.addVideoTrack(V, { frameRate: FPS }); out.addAudioTrack(A); await out.start();
    const total = Math.round(p.c.total * FPS); Object.assign(j, { step: 'images', total }); let i = 0, a = 0;
    for (const sc of p.c.scenes) for (const n = Math.round(sc.dur * FPS), z = i; i < z + n; i++) {
      ctx.setTransform(k, 0, 0, k, 0, 0); draw(ctx, p.c, p.cast, sc, (i - z) / FPS, p.envs); await V.add(i / FPS, 1 / FPS);
      if (a / SR <= i / FPS && a < p.x.length) { const part = p.x.subarray(a, a + SR), b = new AudioBuffer({ length: part.length, sampleRate: SR, numberOfChannels: 1 }); b.copyToChannel(part, 0); await A.add(b); a += SR; }
      j.done = i + 1; if (i % 6 === 0) await new Promise((ok) => setTimeout(ok));
    }
    j.step = 'montage'; await out.finalize(); film[id] = { step: 'fini', key: p.key, format, blob: new Blob([out.target.buffer], { type: 'video/mp4' }) };
  } catch (e) { film[id] = { error: e.message }; }
}
export async function saveFilm(id) {
  const f = film[id]; if (!f?.blob) throw new Error('Fabriquez d’abord la vidéo.');
  const d = await window.claude?.use?.('downloads'); if (!d) throw new Error('Le téléchargement n’est pas disponible ici. Ouvrez la page dans Safari ou Chrome.');
  try { await d.save({ filename: `tarbiya_${id}_${f.format}.mp4`, data: f.blob }); } catch (e) { if (e.code !== 'declined') throw new Error(e.code === 'host_unavailable' ? 'L’application ne peut pas enregistrer la vidéo. Ouvrez la page dans Safari ou Chrome.' : `Téléchargement impossible (${e.message}).`); }
}
export function ask(m) { return new Promise((ok) => { const d = document.createElement('dialog'), p = document.createElement('p'), r = document.createElement('form'); r.method = 'dialog'; r.className = 'row'; p.textContent = m; for (const [v, t] of [['non', 'Annuler'], ['oui', 'Supprimer']]) { const b = document.createElement('button'); b.value = v; b.textContent = t; if (v === 'oui') b.className = 'main'; r.append(b); } d.append(p, r); document.body.append(d); d.onclose = () => { d.remove(); ok(d.returnValue === 'oui'); }; d.showModal(); }); }

// ---- mêmes adresses que le serveur local
export async function api(u, { method = 'GET', body } = {}) {
  const [, kind, id, act, shot] = u.split('/').filter(Boolean), G = method === 'GET';
  if (kind === 'meta') return { cast: (await boot).cast, backgrounds: BACKGROUNDS, ambiences: AMBIENCES, sounds: SOUNDS };
  if (!id && G) { const { pilot } = await boot, q = await dbCall((db) => db.collection('episodes').get()), l = q.docs.map((d) => ({ id: d.id, title: d.data().title })); return l.some((e) => e.id === 'pilote') ? l : [{ id: 'pilote', title: pilot.title }, ...l]; }
  if (!id) { const { title } = JSON.parse(body); if (!title.trim()) throw new Error('Donnez un titre à l’épisode.'); const n = `ep-${Date.now().toString(36)}`; await write(n, { title: title.trim(), scenes: [{ id: 'ouverture', bg: 'sky', ambience: 'birds', hum: true, shots: [{ id: 'titre', card: 'title', dur: 5 }] }, { id: 'scene-1', bg: 'living', time: 'day', ambience: 'birds', cast: { adam: { x: 720, y: 935, look: 0.6 }, salma: { x: 1120, y: 945, look: -0.6 } }, shots: [{ id: 'plan-1', who: 'adam', text: 'السَّلامُ عَلَيْكُمْ!', frame: 'medium', on: 'adam', emo: { adam: 'happy' } }] }] }); return { id: n }; }
  if (!act && G) return read(id);
  if (!act) { const ep = JSON.parse(body), bad = validate(ep, (await boot).cast); if (bad.length) throw new Error(bad.join('\n')); await write(id, ep); return { ok: true }; }
  if (act === 'preview') return prepare(id);
  if (act === 'voices') { if (method === 'POST') await saveRec(id, shot, body); else { const r = await recordings(id); if (r[shot]) { await dbCall((db) => db.doc(`episodes/${id}/voix/${shot}`).delete()); await clearRec(id, shot, r[shot]).catch(() => {}); delete r[shot]; } } return { ok: true }; }
  if (act === 'render') { const { format, size } = body ? JSON.parse(body) : {}; if (!G) { if (film[id]?.running) throw new Error('Une vidéo est déjà en cours.'); render(id, format, size); } const { blob, ...j } = film[id] ?? {}; return j; }
  throw new Error('Action inconnue.');
}
