// Voix d'une réplique : enregistrement humain s'il existe, sinon synthèse mise en cache.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { BUILD, MODEL, epDir, safeId } from './paths.js';
import { FPS } from '../engine/timeline.js';
import { googleVoice } from './google-voice.js';
import { edgeVoice } from './edge-voice.js';

const run = promisify(execFile);
const require = createRequire(import.meta.url);
export const SR = 44100;
const VERSION = 2;
let engine;

function tts() {
  if (engine) return engine;
  const f = (n) => path.join(MODEL, n);
  if (!fs.existsSync(f('tokens.txt'))) throw new Error('La voix arabe n’est pas installée. Lancez : npm run setup');
  const sherpa = require('sherpa-onnx-node');
  engine = new sherpa.OfflineTts({
    model: { vits: { model: f('ar_JO-kareem-medium.onnx'), tokens: f('tokens.txt'), dataDir: f('espeak-ng-data'), noiseScale: 0.55, noiseScaleW: 0.7 }, numThreads: 2, provider: 'cpu' },
    maxNumSentences: 1,
  });
  return engine;
}

export function writeWav(file, x, rate = SR) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(file, b);
}
export function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12;
  while (p + 8 <= b.length && b.toString('latin1', p, p + 4) !== 'data') p += 8 + b.readUInt32LE(p + 4);
  const n = Math.floor((b.length - p - 8) / 2), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = b.readInt16LE(p + 8 + i * 2) / 32768;
  return x;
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

const CLEAN = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse';
const LEVEL = 'highpass=f=70,loudnorm=I=-18:TP=-2:LRA=7';
async function convert(src, dst, filters) {
  const tmp = `${dst}.${process.pid}.${crypto.randomBytes(3).toString('hex')}.tmp.wav`;
  try {
    await run('ffmpeg', ['-v', 'error', '-y', '-i', src, '-af', filters, '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', tmp]);
    if (readWav(tmp).length < SR * 0.1) throw new Error('Aucun son utilisable.');
    fs.renameSync(tmp, dst);
  } finally { fs.rmSync(tmp, { force: true }); }
}

export const recordingPath = (epId, shotId) => {
  if (!safeId(shotId)) throw new Error('Identifiant de réplique invalide.');
  return path.join(epDir(epId), 'voices', `${shotId}.wav`);
};
export async function saveRecording(epId, shotId, src) {
  const dst = recordingPath(epId, shotId);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  await convert(src, dst, `afftdn=nr=10,${CLEAN},${LEVEL}`);
}

export async function voiceFor(ep, shot, cast) {
  const rec = recordingPath(ep.id, shot.id);
  let file = rec, recorded = true;
  if (!fs.existsSync(rec)) {
    recorded = false;
    const kind = process.env.STUDIO_VOIX, g = (kind === 'google' || kind === 'edge') && cast[shot.who][kind], v = g || cast[shot.who].voice, speed = v.speed * (shot.speed ?? 1);
    const key = crypto.createHash('sha1').update(JSON.stringify([VERSION, shot.text, v, speed])).digest('hex').slice(0, 16);
    const dir = path.join(BUILD, 'voices');
    fs.mkdirSync(dir, { recursive: true });
    file = path.join(dir, `${key}.wav`);
    if (!fs.existsSync(file)) {
      const raw = path.join(dir, `${key}.${process.pid}.raw.wav`);
      if (g) await (kind === 'edge' ? edgeVoice : googleVoice)(shot.text, g.name, speed, raw);
      else { const a = tts().generate({ text: shot.text, sid: 0, speed }); writeWav(raw, a.samples, a.sampleRate); }
      const fm = v.formant, p = v.pitch / fm;
      const fx = [`aresample=${SR}`, `asetrate=${Math.round(SR * fm)}`, `aresample=${SR}`, `rubberband=tempo=${(1 / fm).toFixed(4)}:pitch=${p.toFixed(4)}:formant=preserved`, CLEAN, LEVEL];
      try { await convert(raw, file, fx.join(',')); } finally { fs.rmSync(raw, { force: true }); }
    }
  }
  const x = readWav(file);
  return { file, recorded, dur: x.length / SR, env: envelope(x) };
}

export async function voicesFor(ep, cast) {
  const out = {};
  for (const sc of ep.scenes) for (const s of sc.shots) if (s.who) out[s.id] = await voiceFor(ep, s, cast);
  return out;
}
