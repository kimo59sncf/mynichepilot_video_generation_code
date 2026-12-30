import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-'));
process.env.STUDIO_BUILD = `${tmp}/build`; process.env.STUDIO_EPISODES = `${tmp}/episodes`; process.env.STUDIO_OUT = `${tmp}/out`;
const { createStudio } = await import('../tools/server.js');
const { sceneKey, renderEpisode } = await import('../tools/render.js');
const { prepare } = await import('../tools/episode.js');
const { createCanvas } = await import('../tools/canvas.js');
const { createPainter } = await import('../engine/frame.js');
const srv = createStudio(); let base, id;
const j = async (u, o) => { const r = await fetch(base + u, o); return [r.status, await r.json()]; };
before(async () => { await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`; const [s, b] = await j('/api/episodes', { method: 'POST', body: '{"title":"تجربة"}' }); assert.equal(s, 201); id = b.id; });
after(() => { srv.close(); srv.closeAllConnections(); fs.rmSync(tmp, { recursive: true }); });

test('identifiants hostiles et fichiers hors du studio refusés', async () => {
  assert.equal((await fetch(`${base}/api/episodes/..%2Fx`)).status, 400);
  assert.equal((await fetch(`${base}/api/episodes/${id}/voices/..%2F..%2Fx`, { method: 'DELETE' })).status >= 400, true);
  assert.equal((await fetch(`${base}/..%2Fpackage.json`)).status, 404);
  assert.equal((await fetch(`${base}/api/episodes`, { method: 'POST', body: '{"title":"x"}', headers: { Origin: 'http://ailleurs.test' } })).status, 403);
});
test('un scénario invalide est refusé et l’ancien conservé', async () => {
  const [, ep] = await j(`/api/episodes/${id}`), bad = structuredClone(ep); bad.scenes[1].shots[0].text = '';
  const [s, b] = await j(`/api/episodes/${id}`, { method: 'PUT', body: JSON.stringify(bad) }); assert.equal(s, 400); assert.match(b.error, /vide/);
  assert.deepEqual((await j(`/api/episodes/${id}`))[1], ep);
});
test('un enregistrement remplace la synthèse ; un fichier illisible le laisse intact', async () => {
  const wav = `${tmp}/v.wav`; execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=300:d=1.5', wav]);
  const u = `/api/episodes/${id}/voices/plan-1`;
  assert.equal((await j(u, { method: 'POST', body: fs.readFileSync(wav) }))[0], 200);
  assert.equal((await j(u, { method: 'POST', body: 'pas du son' }))[0], 400);
  assert.deepEqual((await j(`/api/episodes/${id}/preview`))[1].recorded, ['plan-1']);
  assert.equal((await j(u, { method: 'DELETE' }))[0], 200);
  assert.deepEqual((await j(`/api/episodes/${id}/preview`))[1].recorded, []);
});
test('le son se lit par morceaux', async () => { const r = await fetch(`${base}/api/episodes/${id}/mix`, { headers: { Range: 'bytes=0-9' } }); assert.equal(r.status, 206); assert.equal((await r.arrayBuffer()).byteLength, 10); });
test('même instant, même image ; modifier une scène n’invalide que celle-ci', async () => {
  const p = await prepare(id), img = () => { const c = createCanvas(1920, 1080); createPainter(createCanvas)(c.getContext('2d'), p.c, p.cast, p.c.scenes[1], 0.7, p.envs); return Buffer.from(c.data()); };
  assert.ok(img().equals(img()));
  const k = (c) => c.scenes.map((s) => sceneKey(c, s, p.envs, p.cast)), a = k(p.c), c = structuredClone(p.c); c.scenes[0].shots[0].dur += 1; c.scenes[1].start += 1; const b = k(c);
  assert.notEqual(a[0], b[0]); assert.equal(a[1], b[1]);
});
test('le rendu reprend, sans utiliser un segment interrompu', async () => {
  const dir = `${tmp}/build/segments/${id}-16x9`; fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(`${dir}/a.mp4.9.tmp.mp4`, 'x');
  const a = await renderEpisode(id, { jobs: 2 }); assert.equal(a.reused, 0); assert.ok(!fs.existsSync(`${dir}/a.mp4.9.tmp.mp4`));
  const [ep] = [(await j(`/api/episodes/${id}`))[1]]; ep.scenes[1].shots[0].emo.adam = 'sad'; await j(`/api/episodes/${id}`, { method: 'PUT', body: JSON.stringify(ep) });
  const b = await renderEpisode(id, { jobs: 2 }); assert.equal(b.reused, 1);
  const d = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', b.file]); assert.ok(Math.abs(d - b.seconds) < 0.1);
});
test('le format vertical sort en 1080x1920, à côté du paysage', async () => {
  const r = await renderEpisode(id, { jobs: 2, format: '9x16' }); assert.ok(r.file.endsWith(`${id}_9x16.mp4`));
  assert.equal(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', r.file]).toString().trim(), '1080,1920');
  await assert.rejects(renderEpisode(id, { format: '4x3' }), /Format inconnu/);
});
