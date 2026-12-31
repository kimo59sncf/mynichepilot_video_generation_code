// Voix calculées dans le navigateur : espeak-ng (phonèmes) puis un modèle Piper par voix.
import * as ort from './ort/ort.wasm.min.mjs';
import { SR } from './engine/sound.js';
import { resample, shift, polish } from './engine/timbre.js';
ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL('./ort/', import.meta.url).href;
const ready = {};
async function get(url, tick) {
  const r = await fetch(new URL(url, import.meta.url)); if (!r.ok) throw new Error(`Fichier de voix introuvable (${r.status}).`);
  const parts = [], rd = r.body.getReader(); let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tick(value.length); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
async function init(id) {
  const { espeak, wasm, voix } = await (await fetch(new URL('./voix/modele.json', import.meta.url))).json(), { files, total, lang, sid } = voix[id]; let got = 0; const tick = (n) => { got += n; postMessage({ load: Math.min(1, got / total) }); };
  globalThis.createPiperPhonemize = (await import('./voix/phonemes.js')).default;
  const [data, bin, ...model] = await Promise.all([get(espeak, tick), get(wasm, tick), ...files.map((f) => get(f, tick))]);
  const all = new Uint8Array(model.reduce((s, m) => s + m.length, 0)); let o = 0; for (const m of model) { all.set(m, o); o += m.length; }
  const session = await ort.InferenceSession.create(all, { executionProviders: ['wasm'] });
  return { session, data, bin, lang, sid };
}
async function phonemes({ data, bin, lang }, text) {
  let out = ''; const m = await globalThis.createPiperPhonemize({ print: (t) => { out += t; }, printErr: () => {}, wasmBinary: bin, getPreloadedPackage: () => data.buffer.slice(0), locateFile: (f) => f });
  m.callMain(['-l', lang, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']);
  return JSON.parse(out).phoneme_ids;
}
async function speak(text, v, speed) {
  const e = await (ready[v.m ?? 'ar'] ??= init(v.m ?? 'ar').catch((x) => { delete ready[v.m ?? 'ar']; throw x; })), ids = await phonemes(e, text);
  const r = await e.session.run({ input: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), input_lengths: new ort.Tensor('int64', BigInt64Array.of(BigInt(ids.length))), scales: new ort.Tensor('float32', Float32Array.of(0.55, 1 / speed, 0.7)), ...(e.sid === undefined ? {} : { sid: new ort.Tensor('int64', BigInt64Array.of(BigInt(e.sid))) }) });
  return polish(resample(shift(Object.values(r)[0].data, 22050, v.pitch, v.formant), 22050, SR), SR);
}
let queue = Promise.resolve();
onmessage = ({ data: { n, text, v, speed } }) => { queue = queue.then(async () => { try { const x = await speak(text, v, speed); postMessage({ n, x }, [x.buffer]); } catch (e) { postMessage({ n, error: e.message }); } }); };
