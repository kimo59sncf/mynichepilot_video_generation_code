// Lecture, écriture et préparation (voix + minutage) des épisodes.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { BUILD, EPISODES, ROOT, epDir, safeId } from './paths.js';
import { validate, compile } from '../engine/timeline.js';
import { voicesFor } from './voice.js';
import { mixEpisode } from './audio.js';

export const loadCast = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'series/cast.json'), 'utf8'));
export const load = (id) => { const f = path.join(epDir(id), 'episode.json'); if (!fs.existsSync(f)) throw Object.assign(new Error('Épisode introuvable.'), { status: 404 }); return { ...JSON.parse(fs.readFileSync(f, 'utf8')), id }; };
export const list = () => (fs.existsSync(EPISODES) ? fs.readdirSync(EPISODES) : []).filter((d) => safeId(d) && fs.existsSync(path.join(EPISODES, d, 'episode.json'))).map((id) => ({ id, title: load(id).title }));
export const check = (ep) => { const e = validate(ep, loadCast()); if (e.length) throw Object.assign(new Error(e.join('\n')), { status: 400 }); };
export function save(id, ep) {
  const dir = epDir(id); ep = { ...ep, id }; check(ep);
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, 'episode.json'), tmp = `${f}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(ep, null, 2)); fs.renameSync(tmp, f);
}
export const sha = (x) => crypto.createHash('sha1').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 16);

export async function prepare(id) {
  const ep = load(id), cast = loadCast(); check(ep);
  const voices = await voicesFor(ep, cast), ids = Object.keys(voices);
  const c = compile(ep, Object.fromEntries(ids.map((k) => [k, voices[k].dur])));
  const envs = Object.fromEntries(ids.map((k) => [k, voices[k].env]));
  const recorded = ids.filter((k) => voices[k].recorded);
  return { c, cast, voices, envs, recorded, key: sha([c, envs, fs.readFileSync(path.join(ROOT, 'engine/sound.js'), 'utf8')]) };
}
export function soundtrack(p) {
  const f = path.join(BUILD, 'mix', `${p.c.id}-${p.key}.wav`);
  if (!fs.existsSync(f)) { fs.mkdirSync(path.dirname(f), { recursive: true }); for (const o of fs.readdirSync(path.dirname(f))) if (o.startsWith(`${p.c.id}-`) && o.length === path.basename(f).length) fs.rmSync(path.join(path.dirname(f), o)); mixEpisode(p.c, p.voices, f); }
  return f;
}
