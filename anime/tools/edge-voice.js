// Voix Edge, par le module Python edge-tts. Gratuit et sans clé, mais service non officiel : il peut s'interrompre.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
const run = promisify(execFile);
export async function edgeVoice(text, voice, speed, out) {
  const pct = Math.round((speed - 1) * 100), py = process.env.STUDIO_PYTHON ?? (process.platform === 'win32' ? 'python' : 'python3');
  try { await run(py, ['-m', 'edge_tts', '--voice', voice, `--rate=${pct < 0 ? '' : '+'}${pct}%`, `--text=${text}`, '--write-media', out, ...(process.env.HTTPS_PROXY ? ['--proxy', process.env.HTTPS_PROXY] : [])], { timeout: 60_000, env: { ...process.env, PYTHONUTF8: '1' } }); }
  catch (e) { fs.rmSync(out, { force: true }); throw new Error(`La voix en ligne Edge n’a pas répondu. Vérifiez internet et réessayez, ou choisissez la voix locale. (${String(e.stderr || e.message).trim().split('\n').at(-1)})`); }
  if (!fs.existsSync(out) || !fs.statSync(out).size) throw new Error('La voix en ligne Edge a renvoyé un son vide.');
}
