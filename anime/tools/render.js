// Rendu : scènes découpées en segments, calculés en parallèle et gardés en cache.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BUILD, OUT, ROOT } from './paths.js';
import { FPS, srt } from '../engine/timeline.js';
import { FORMATS } from '../engine/frame.js';
import { prepare, soundtrack, sha } from './episode.js';

const SELF = fileURLToPath(import.meta.url), CHUNK = FPS * 8;
const engineKey = () => sha(['timeline', 'characters', 'backgrounds', 'effects', 'frame'].map((f) => fs.readFileSync(path.join(ROOT, 'engine', `${f}.js`), 'utf8')).join('') + fs.readFileSync(SELF, 'utf8'));

export function sceneKey(c, sc, envs, cast, engine = engineKey()) {
  const { start, ...rest } = sc;
  return sha([engine, rest, sc.shots.map((s) => envs[s.id] ?? 0), Object.entries(cast).map(([k, v]) => [k, v.look]), sc.shots.some((s) => s.card === 'title') ? c.title : 0]);
}

function ff(args, feed) {
  return new Promise((ok, ko) => {
    const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: [feed ? 'pipe' : 'ignore', 'ignore', 'pipe'] });
    let err = ''; p.stderr.on('data', (d) => (err += d)); p.on('error', () => ko(new Error('ffmpeg est introuvable.')));
    p.on('close', (n) => (n ? ko(new Error(`ffmpeg : ${err.trim()}`)) : ok()));
    if (feed) { p.stdin.on('error', () => {}); feed(p.stdin).catch((e) => { p.kill(); ko(e); }); }
  });
}

async function worker() {
  const { createCanvas } = await import('./canvas.js'), { createPainter } = await import('../engine/frame.js');
  let cv, ctx, draw, job, W, H;
  process.on('message', async (m) => {
    if (m.init) { job = m.init; [W, H] = FORMATS[job.format]; cv = createCanvas(W, H); ctx = cv.getContext('2d'); draw = createPainter(createCanvas, job.format); return; }
    try {
      const sc = job.c.scenes[m.scene], tmp = `${m.file}.${process.pid}.tmp.mp4`;
      await ff(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-threads', '1', '-preset', 'veryfast', '-crf', '19', '-tune', 'animation', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-g', '48', tmp], async (inp) => {
        for (let f = m.from; f < m.to; f++) { draw(ctx, job.c, job.cast, sc, f / FPS, job.envs, { subtitles: job.subtitles }); if (!inp.write(Buffer.from(cv.data()))) await new Promise((r) => inp.once('drain', r)); }
        inp.end();
      });
      fs.renameSync(tmp, m.file); process.send({ done: m.to - m.from });
    } catch (e) { process.send({ error: e.message }); }
  });
  process.on('disconnect', () => process.exit());
  process.send({ ready: true });
}

export async function renderEpisode(id, { onProgress = () => {}, subtitles = true, format = '16x9', name = format === '16x9' ? id : `${id}_${format}`, jobs = Math.max(1, os.availableParallelism()) } = {}) {
  if (!FORMATS[format]) throw new Error(`Format inconnu : ${format}.`);
  onProgress({ step: 'voix', done: 0, total: 1 });
  const p = await prepare(id), { c, cast, envs } = p, dir = path.join(BUILD, 'segments', `${id}-${format}`), eng = engineKey();
  fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.tmp.mp4')) fs.rmSync(path.join(dir, f));
  const segs = c.scenes.flatMap((sc, scene) => { const n = Math.round(sc.dur * FPS), k = sceneKey(c, sc, envs, cast, eng), a = []; for (let from = 0; from < n; from += CHUNK) a.push({ scene, from, to: Math.min(n, from + CHUNK), file: path.join(dir, `${k}${subtitles ? '' : '-nu'}-${from}.mp4`) }); return a; });
  const todo = segs.filter((s) => !fs.existsSync(s.file)), total = segs.reduce((a, s) => a + s.to - s.from, 0);
  let done = total - todo.reduce((a, s) => a + s.to - s.from, 0); const reused = segs.length - todo.length;
  onProgress({ step: 'images', done, total });
  const queue = [...todo];
  if (queue.length) await new Promise((ok, ko) => {
    const kids = []; let live = 0, over = false;
    const stop = (e) => { if (over) return; over = true; kids.forEach((k) => k.kill()); e ? ko(e) : ok(); };
    for (let i = 0; i < Math.min(jobs, queue.length); i++) {
      const k = fork(SELF, ['--worker'], { stdio: 'inherit' }); kids.push(k); live++; let busy = false;
      const next = () => { const s = queue.shift(); busy = !!s; if (s) k.send(s); else { k.disconnect(); } };
      k.on('message', (m) => { if (m.error) return stop(new Error(m.error)); if (m.ready) k.send({ init: { c, cast, envs, subtitles, format } }); else { done += m.done; onProgress({ step: 'images', done, total }); } next(); });
      k.on('error', stop); k.on('exit', () => { if (busy) stop(new Error('Un processus de rendu s’est arrêté. Relancez : les scènes finies sont conservées.')); else if (!--live) stop(); });
    }
  });
  onProgress({ step: 'montage', done: total, total });
  const wav = soundtrack(p), listFile = path.join(dir, 'liste.txt'), out = path.join(OUT, `${name}.mp4`), tmp = path.join(OUT, `${name}.part.mp4`);
  fs.writeFileSync(listFile, segs.map((s) => `file '${s.file.replaceAll('\\', '/').replaceAll("'", "'\\''")}'`).join('\n'));
  await ff(['-f', 'concat', '-safe', '0', '-i', listFile, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-t', String(c.total), '-movflags', '+faststart', '-metadata', `title=${c.title}`, '-metadata:s:a:0', 'language=ara', tmp]);
  fs.renameSync(tmp, out); fs.writeFileSync(path.join(OUT, `${name}.srt`), srt(c));
  const keep = new Set([...segs.map((s) => path.basename(s.file)), 'liste.txt']); for (const f of fs.readdirSync(dir)) if (!keep.has(f)) fs.rmSync(path.join(dir, f));
  onProgress({ step: 'fini', done: total, total });
  return { file: out, c, seconds: c.total, segments: segs.length, reused };
}

if (process.argv.includes('--worker')) worker();
else if (process.argv[1] === SELF) {
  const id = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'pilote', t = Date.now(); let last = -1;
  const format = process.argv.find((a) => a.startsWith('--format='))?.slice(9);
  renderEpisode(id, { format, subtitles: !process.argv.includes('--sans-sous-titres'), onProgress: (p) => { const k = Math.floor(p.done / p.total * 10); if (p.step !== 'images' || k !== last) console.log(`${p.step} ${Math.floor(100 * p.done / p.total)} %`); last = k; } })
    .then((r) => console.log(`${r.file}\n${r.seconds.toFixed(1)} s de film en ${((Date.now() - t) / 1000).toFixed(0)} s (${r.reused}/${r.segments} segments repris)`))
    .catch((e) => { console.error(e.message); process.exitCode = 1; });
}
