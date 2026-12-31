// Prépare les voix naturelles (Edge) d'épisodes du studio en ligne : node tools/voix-naturelles.js episode.json [...]
// Les fichiers vont dans out/en-ligne/voix/pretes ; il reste à les envoyer avec liste.json. Le texte des répliques est envoyé au service de Microsoft.
import fs from 'node:fs'; import path from 'node:path'; import { OUT } from './paths.js'; import { edgeVoice } from './edge-voice.js'; import { lineKey } from '../enligne/cle.js'; import { langue, narrateur, parle } from '../engine/parole.js';
const D = path.join(OUT, 'en-ligne/voix/pretes'), L = path.join(D, 'liste.json'), keys = new Set(JSON.parse(fs.readFileSync(L, 'utf8'))), jobs = [];
for (const f of process.argv.slice(2)) { const ep = JSON.parse(fs.readFileSync(f, 'utf8')), N = narrateur(ep); for (const r of ep.repliques) { if (!r.voix?.trim()) continue; const k = lineKey({ who: N.cle, text: r.voix }); if (!keys.has(k)) { keys.add(k); jobs.push([k, parle(r.voix, langue(ep), ['hadith', 'ayah'].includes(r.type)), N]); } } }
const work = async () => { for (let j; (j = jobs.shift());) { await edgeVoice(j[1], j[2].edge, 1 + j[2].rate / 100, path.join(D, `${j[0]}.mp3`)); console.log(`${j[0]}.mp3`); } };
await Promise.all([1, 2, 3, 4].map(work)); fs.writeFileSync(L, JSON.stringify([...keys]));
