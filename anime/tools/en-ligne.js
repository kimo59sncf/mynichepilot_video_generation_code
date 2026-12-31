// Prépare la version en ligne du studio dans out/en-ligne : node tools/en-ligne.js <dossier des bibliothèques>
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { MODEL, OUT, ROOT } from './paths.js'; import { load, loadCast } from './episode.js'; import { voiceFor } from './voice.js'; import { lineKey } from '../enligne/cle.js';
const lib = process.argv[2], D = path.join(OUT, 'en-ligne'), at = (...p) => path.join(D, ...p); if (!lib) throw new Error('Indiquez le dossier des bibliothèques.');
fs.rmSync(D, { recursive: true, force: true }); for (const d of ['engine', 'fonts', 'ort', 'voix/pretes']) fs.mkdirSync(at(d), { recursive: true });
const rel = (s) => s.replaceAll("'/engine/", "'./engine/");
for (const f of fs.readdirSync(path.join(ROOT, 'engine'))) fs.copyFileSync(path.join(ROOT, 'engine', f), at('engine', f));
for (const f of fs.readdirSync(path.join(ROOT, 'enligne'))) fs.copyFileSync(path.join(ROOT, 'enligne', f), at(f));
fs.writeFileSync(at('app.js'), rel(fs.readFileSync(path.join(ROOT, 'studio/app.js'), 'utf8')));
fs.writeFileSync(at('style.css'), fs.readFileSync(path.join(ROOT, 'studio/style.css'), 'utf8').replace(/\/fonts\/\w+\/files\//g, 'fonts/'));
for (const [p, w] of [['cairo', 700], ['cairo', 800], ['cairo', 900], ['amiri', 700]]) fs.copyFileSync(path.join(ROOT, 'node_modules/@fontsource', p, 'files', `${p}-arabic-${w}-normal.woff2`), at('fonts', `${p}-arabic-${w}-normal.woff2`));
fs.copyFileSync(path.join(ROOT, 'node_modules/@fontsource/cairo/files/cairo-latin-800-normal.woff2'), at('fonts', 'cairo-latin-800-normal.woff2'));
fs.writeFileSync(at('anime.html'), fs.readFileSync(path.join(ROOT, 'studio/index.html'), 'utf8').replace('</title>', '</title><meta name="claude:search" content="Studio de dessin animé en arabe : on écrit les scènes et les répliques d’une famille animée, on choisit décors, émotions et cadrages, on enregistre ou on fait lire les voix, puis on fabrique une vidéo en paysage ou en vertical. Montage vidéo, éditeur de cartoon.">').replace('"/style.css"', '"style.css"').replace('"/app.js"', '"app.js"'));
const ep = load('pilote'), cast = loadCast(); fs.writeFileSync(at('pilote.json'), JSON.stringify(ep, null, 1)); fs.writeFileSync(at('cast.json'), JSON.stringify(cast, null, 1));
const keys = []; for (const s of ep.scenes.flatMap((x) => x.shots).filter((x) => x.who)) { const k = lineKey(s), v = await voiceFor(ep, s, cast); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', v.file, '-b:a', '96k', at('voix/pretes', `${k}.mp3`)]); keys.push(k); }
const tele = path.join(ROOT, '../episodes/ghars_sadaqa.json'), hamed = { hamed: { voice: { speed: 1, pitch: 1, formant: 1 }, edge: { name: 'ar-SA-HamedNeural', speed: 0.92, pitch: 1, formant: 1 } } };
fs.copyFileSync(tele, at('ghars_sadaqa.json')); fs.renameSync(at('tele.html'), at('index.html'));
for (const [i, r] of JSON.parse(fs.readFileSync(tele, 'utf8')).repliques.entries()) { const s = { id: `r${i + 1}`, who: 'hamed', text: r.voix }, k = lineKey(s), v = await voiceFor({ id: 'ghars-sadaqa' }, s, hamed); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', v.file, '-b:a', '96k', at('voix/pretes', `${k}.mp3`)]); keys.push(k); }
fs.writeFileSync(at('voix/pretes/liste.json'), JSON.stringify(keys));
const P = path.join(lib, 'piper-wasm/package/build'), O = path.join(lib, 'onnx/package/dist');
for (const f of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) fs.copyFileSync(path.join(O, f), at('ort', f));
fs.copyFileSync(path.join(lib, 'mediabunny/package/dist/bundles/mediabunny.min.mjs'), at('mediabunny.min.mjs'));
fs.writeFileSync(at('voix/phonemes.js'), fs.readFileSync(path.join(P, 'piper_phonemize.js'), 'utf8') + '\nexport default createPiperPhonemize;\n');
let total = 0; const put = (n, b) => { fs.writeFileSync(at('voix', n), b); total += b.length; return `./voix/${n}`; };
const Z = 22e6, espeak = put('espeak.bin', fs.readFileSync(path.join(P, 'piper_phonemize.data'))), wasm = put('phonemes.wasm', fs.readFileSync(path.join(P, 'piper_phonemize.wasm'))), socle = total, voix = {};
// Voix françaises : siwis (femme) et upmc, voix 1 (homme), dépliées dans <bibliothèques>/fr/.
for (const [id, file, lang, sid] of [['ar', path.join(MODEL, 'ar_JO-kareem-medium.onnx'), 'ar'], ['fr_femme', path.join(lib, 'fr/siwis/fr_FR-siwis-medium.onnx'), 'fr'], ['fr_homme', path.join(lib, 'fr/upmc/fr_FR-upmc-medium.onnx'), 'fr', 1]]) { const m = fs.readFileSync(file), files = []; for (let i = 0; i * Z < m.length; i++) files.push(put(`${id === 'ar' ? 'modele' : id}-${i + 1}.bin`, m.subarray(i * Z, (i + 1) * Z))); voix[id] = { files, lang, sid, total: socle + m.length }; }
fs.writeFileSync(at('voix/modele.json'), JSON.stringify({ espeak, wasm, voix }));
console.log(D);
