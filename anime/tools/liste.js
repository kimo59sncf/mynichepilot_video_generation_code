// Épisodes et leur éventuel problème, en JSON, pour MyNichePilot.
import fs from 'node:fs'; import path from 'node:path'; import { EPISODES, safeId } from './paths.js'; import { loadCast } from './episode.js'; import { validate } from '../engine/timeline.js';
const cast = loadCast(), out = [];
for (const id of fs.readdirSync(EPISODES).filter(safeId).sort()) {
  const f = path.join(EPISODES, id, 'episode.json'); if (!fs.existsSync(f)) continue;
  const it = { file: id, titre: id, repliques: 0, sources: [], erreur: null };
  try { const ep = JSON.parse(fs.readFileSync(f, 'utf8')); it.erreur = validate(ep, cast).join('\n') || null; const s = ep.scenes.flatMap((x) => x.shots); Object.assign(it, { titre: ep.title, repliques: s.filter((x) => x.who).length, sources: [...new Set(s.map((x) => x.source).filter(Boolean))] }); } catch (e) { it.erreur ??= `Fichier illisible : ${e.message}`; }
  out.push(it);
}
console.log(JSON.stringify(out));
