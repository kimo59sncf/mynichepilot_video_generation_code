// Studio en ligne : tout se calcule dans le navigateur, les épisodes sont gardés dans la base privée de la page.
import { BACKGROUNDS, FPS, compile, validate } from './engine/timeline.js';
import { AMBIENCES, SOUNDS, SR, envelope, wavBytes } from './engine/sound.js';
import { createPainter, FORMATS } from './engine/frame.js';
import { hash, lineKey } from './cle.js';
import { ask, cache, caller, canvas, clearRec, dbCall, decode, encode, json, onStatus, recorded, recordings, save, saveRec, speak, status } from './commun.js';
export { ask, onStatus };

export const online = true;
const boot = (async () => ({ cast: await json('./cast.json'), pilot: await json('./pilote.json'), ready: new Set(await json('./voix/pretes/liste.json')) }))();
// ---- épisodes
async function read(id) { const s = await dbCall((db) => db.doc(`episodes/${id}`).get()); if (s.exists) return structuredClone(s.data()); if (id === 'pilote') return structuredClone((await boot).pilot); throw new Error('Cet épisode n’existe plus.'); }
const write = (id, ep) => dbCall((db) => db.doc(`episodes/${id}`).set({ ...ep, id }));

// ---- voix de synthèse : prête, déjà calculée sur cet appareil, ou calculée maintenant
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
  const rs = await recordings(`episodes/${id}`), shots = ep.scenes.flatMap((s) => s.shots).filter((s) => s.who), voices = {}; let done = 0, err = null;
  await Promise.all(shots.map(async (s) => { try { voices[s.id] = rs[s.id] ? await recorded(`episodes/${id}`, s.id, rs[s.id]) : await line(s, cast); } catch (e) { err ??= e; } status(`Voix : ${++done} sur ${shots.length}`); }));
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
    const p = await prepare(id), [W, H] = FORMATS[format], k = size / 1080, draw = createPainter(canvas, format), starts = p.c.scenes.map((sc) => Math.round(sc.start * FPS)); let n = 0;
    const blob = await encode({ w: W * k, h: H * k, fps: FPS, total: Math.round(p.c.total * FPS), sound: p.x, bitrate: size === 1080 ? 5e6 : 2.5e6, j, paint: (ctx, i) => { while (n + 1 < starts.length && i >= starts[n + 1]) n++; ctx.setTransform(k, 0, 0, k, 0, 0); draw(ctx, p.c, p.cast, p.c.scenes[n], (i - starts[n]) / FPS, p.envs); } });
    film[id] = { step: 'fini', key: p.key, format, blob };
  } catch (e) { film[id] = { error: e.message }; }
}
export async function saveFilm(id) { const f = film[id]; if (!f?.blob) throw new Error('Fabriquez d’abord la vidéo.'); await save(`tarbiya_${id}_${f.format}.mp4`, f.blob); }

// ---- mêmes adresses que le serveur local
export async function api(u, { method = 'GET', body } = {}) {
  const [, kind, id, act, shot] = u.split('/').filter(Boolean), G = method === 'GET';
  if (kind === 'meta') return { cast: (await boot).cast, backgrounds: BACKGROUNDS, ambiences: AMBIENCES, sounds: SOUNDS };
  if (!id && G) { const { pilot } = await boot, q = await dbCall((db) => db.collection('episodes').get()), l = q.docs.map((d) => ({ id: d.id, title: d.data().title })); return l.some((e) => e.id === 'pilote') ? l : [{ id: 'pilote', title: pilot.title }, ...l]; }
  if (!id) { const { title } = JSON.parse(body); if (!title.trim()) throw new Error('Donnez un titre à l’épisode.'); const n = `ep-${Date.now().toString(36)}`; await write(n, { title: title.trim(), scenes: [{ id: 'ouverture', bg: 'sky', ambience: 'birds', hum: true, shots: [{ id: 'titre', card: 'title', dur: 5 }] }, { id: 'scene-1', bg: 'living', time: 'day', ambience: 'birds', cast: { adam: { x: 720, y: 935, look: 0.6 }, salma: { x: 1120, y: 945, look: -0.6 } }, shots: [{ id: 'plan-1', who: 'adam', text: 'السَّلامُ عَلَيْكُمْ!', frame: 'medium', on: 'adam', emo: { adam: 'happy' } }] }] }); return { id: n }; }
  if (!act && G) return read(id);
  if (!act) { const ep = JSON.parse(body), bad = validate(ep, (await boot).cast); if (bad.length) throw new Error(bad.join('\n')); await write(id, ep); return { ok: true }; }
  if (act === 'preview') return prepare(id);
  if (act === 'voices') { if (method === 'POST') await saveRec(`episodes/${id}`, shot, body); else { const r = await recordings(`episodes/${id}`); if (r[shot]) { await dbCall((db) => db.doc(`episodes/${id}/voix/${shot}`).delete()); await clearRec(`episodes/${id}`, shot, r[shot]).catch(() => {}); delete r[shot]; } } return { ok: true }; }
  if (act === 'render') { const { format, size } = body ? JSON.parse(body) : {}; if (!G) { if (film[id]?.running) throw new Error('Une vidéo est déjà en cours.'); render(id, format, size); } const { blob, ...j } = film[id] ?? {}; return j; }
  throw new Error('Action inconnue.');
}
