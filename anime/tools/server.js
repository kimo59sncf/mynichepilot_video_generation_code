import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { BUILD, OUT, ROOT, safeId } from './paths.js';
import { load, save, list, loadCast, prepare, soundtrack } from './episode.js';
import { recordingPath, saveRecording } from './voice.js';
import { renderEpisode } from './render.js';
import { BACKGROUNDS } from '../engine/timeline.js';
import { FORMATS } from '../engine/frame.js';
import { AMBIENCES, SOUNDS } from './audio.js';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.wav': 'audio/wav', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.srt': 'text/plain; charset=utf-8' };
const fail = (status, m) => Object.assign(new Error(m), { status });

function body(req, max) {
  return new Promise((ok, ko) => { const a = []; let n = 0; req.on('data', (d) => { if ((n += d.length) > max) { ko(fail(413, 'Fichier trop volumineux.')); req.resume(); } else a.push(d); }); req.on('end', () => ok(Buffer.concat(a))); req.on('error', ko); });
}
function sendFile(req, res, f, name) {
  if (!fs.existsSync(f)) throw fail(404, 'Fichier introuvable.');
  const size = fs.statSync(f).size, h = { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' };
  if (name) h['Content-Disposition'] = `attachment; filename="${name}"`;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  let a = 0, b = size - 1, code = 200;
  if (m && (m[1] || m[2])) { if (m[1]) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); } else a = Math.max(0, size - +m[2]); if (a > b) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); return res.end(); } code = 206; h['Content-Range'] = `bytes ${a}-${b}/${size}`; }
  h['Content-Length'] = b - a + 1; res.writeHead(code, h); fs.createReadStream(f, { start: a, end: b }).on('error', () => res.destroy()).pipe(res);
}

export function createStudio() {
  const jobs = {};
  // La synthèse n'est pas réentrante : une préparation à la fois.
  let chain = Promise.resolve(); const serial = (f) => { const p = chain.then(f); chain = p.catch(() => {}); return p; };
  async function route(req, res) {
    const host = req.headers.host ?? '', org = req.headers.origin;
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) || (org && org !== `http://${host}`)) throw fail(403, 'Accès refusé.');
    const url = new URL(req.url, 'http://x'), parts = url.pathname.split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { throw fail(400, 'Adresse invalide.'); } }), G = req.method === 'GET';
    const json = (x, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(x)); };
    if (parts[0] !== 'api') {
      if (!G) throw fail(405, 'Méthode refusée.');
      const [dir, sub] = parts[0] === 'engine' ? ['engine', parts.slice(1)] : parts[0] === 'fonts' ? ['node_modules/@fontsource', parts.slice(1)] : ['studio', parts.length ? parts : ['index.html']];
      const base = path.join(ROOT, dir), f = path.resolve(base, ...sub);
      if (!f.startsWith(base + path.sep) || (dir.startsWith('node') && !f.endsWith('.woff2')) || (fs.existsSync(f) && !fs.statSync(f).isFile())) throw fail(404, 'Fichier introuvable.');
      return sendFile(req, res, f);
    }
    const [, kind, id, act, shot] = parts;
    if (kind === 'meta' && G) return json({ cast: loadCast(), backgrounds: BACKGROUNDS, ambiences: AMBIENCES, sounds: SOUNDS });
    if (kind !== 'episodes') throw fail(404, 'Adresse inconnue.');
    if (!id) {
      if (G) return json(list());
      if (req.method !== 'POST') throw fail(405, 'Méthode refusée.');
      const { title } = parse(await body(req, 1e5)); if (typeof title !== 'string' || !title.trim()) throw fail(400, 'Donnez un titre à l’épisode.');
      const nid = `ep-${crypto.randomBytes(4).toString('hex')}`;
      save(nid, { title: title.trim(), scenes: [{ id: 'ouverture', bg: 'sky', ambience: 'birds', hum: true, shots: [{ id: 'titre', card: 'title', dur: 5 }] }, { id: 'scene-1', bg: 'living', time: 'day', ambience: 'birds', cast: { adam: { x: 720, y: 935, look: 0.6 }, salma: { x: 1120, y: 945, look: -0.6 } }, shots: [{ id: 'plan-1', who: 'adam', text: 'السَّلامُ عَلَيْكُمْ!', frame: 'medium', on: 'adam', emo: { adam: 'happy' } }] }] });
      return json({ id: nid }, 201);
    }
    if (!safeId(id)) throw fail(400, 'Identifiant d’épisode invalide.');
    if (!act) { if (G) return json(load(id)); if (req.method === 'PUT') { load(id); save(id, parse(await body(req, 5e6))); return json({ ok: true }); } }
    if (act === 'preview' && G) { const p = await serial(() => prepare(id)); return json({ c: p.c, cast: p.cast, envs: p.envs, recorded: p.recorded, key: p.key }); }
    if (act === 'mix' && G) return sendFile(req, res, await serial(async () => soundtrack(await prepare(id))));
    if (act === 'voices' && shot) {
      load(id); const f = recordingPath(id, shot);
      if (req.method === 'DELETE') { fs.rmSync(f, { force: true }); return json({ ok: true }); }
      if (req.method === 'POST') {
        const b = await body(req, 6e7), dir = path.join(BUILD, 'tmp'), tmp = path.join(dir, crypto.randomUUID()); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(tmp, b);
        try { await saveRecording(id, shot, tmp); } catch (e) { console.error(e.message); throw fail(400, 'Ce fichier audio est illisible ou silencieux. La voix précédente est conservée.'); } finally { fs.rmSync(tmp, { force: true }); }
        return json({ ok: true });
      }
    }
    if (act === 'render') {
      if (G) return json(jobs[id] ?? { step: fs.existsSync(path.join(OUT, `${id}.mp4`)) ? 'ancien' : 'aucun' });
      if (req.method === 'POST') {
        load(id); const { format = '16x9' } = parse(await body(req, 1e4)); if (!Object.hasOwn(FORMATS, format)) throw fail(400, 'Format inconnu.');
        if (Object.values(jobs).some((j) => j.running)) throw fail(409, 'Un export est déjà en cours.');
        const j = (jobs[id] = { running: true, step: 'voix', done: 0, total: 1 });
        renderEpisode(id, { format, onProgress: (p) => Object.assign(j, p) }).then(() => { j.running = false; }, (e) => Object.assign(j, { running: false, step: 'erreur', error: e.message }));
        return json({ ok: true }, 202);
      }
    }
    if ((act === 'film.mp4' || act === 'film.srt') && G) { const n = `${id}${url.searchParams.get('format') === '9x16' ? '_9x16' : ''}${path.extname(act)}`; return sendFile(req, res, path.join(OUT, n), n); }
    throw fail(404, 'Adresse inconnue.');
  }
  return http.createServer((req, res) => route(req, res).catch((e) => { if (!e.status) console.error(e); if (res.headersSent) return res.destroy(); res.writeHead(e.status ?? 500, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ error: e.message })); }));
}
function parse(b) { try { return JSON.parse(b.toString('utf8') || '{}') ?? {}; } catch { throw fail(400, 'Données illisibles.'); } }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = +(process.env.PORT ?? 4321);
  createStudio().on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Le port ${port} est déjà pris. Essayez : PORT=4400 npm run studio` : e.message); process.exit(1); }).listen(port, '127.0.0.1', () => console.log(`Studio ouvert : http://localhost:${port}`));
}
