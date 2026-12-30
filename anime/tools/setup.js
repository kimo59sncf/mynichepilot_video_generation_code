// Télécharge la voix arabe gratuite (67 Mo) si elle manque.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { MODEL } from './paths.js';
const url = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-ar_JO-kareem-medium.tar.bz2';
if (fs.existsSync(path.join(MODEL, 'tokens.txt'))) console.log('Voix arabe déjà installée.');
else {
  const dir = path.dirname(MODEL), tmp = path.join(dir, 'voix.tar.bz2');
  fs.mkdirSync(dir, { recursive: true });
  console.log('Téléchargement de la voix arabe (67 Mo)…');
  execFileSync('curl', ['-fL', '--retry', '3', '-o', tmp, url], { stdio: 'inherit' });
  execFileSync('tar', ['xjf', tmp, '-C', dir]);
  fs.rmSync(tmp);
  console.log('Voix arabe installée.');
}
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { console.error('ffmpeg est introuvable : installez-le depuis https://ffmpeg.org'); process.exitCode = 1; }
