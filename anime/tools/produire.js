// Production depuis MyNichePilot : journal lisible par son interface et fiche de validation à côté de la vidéo.
import fs from 'node:fs'; import path from 'node:path';
import { OUT } from './paths.js'; import { FPS, compile } from '../engine/timeline.js'; import { load } from './episode.js'; import { renderEpisode } from './render.js';
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
try {
  const id = arg('episode'), ep = load(id), fmt = arg('format');
  for (const format of fmt === 'tous' ? ['9x16', '16x9'] : [fmt]) {
    const name = `anime_${id}_${format}`; let last = -1;
    const r = await renderEpisode(id, { format, name, onProgress: ({ step, done, total }) => {
      const p = Math.floor(10 * done / total) * 10;
      if (step === 'voix') console.log('>>> Synthèse vocale des répliques');
      else if (step === 'images' && last < 0) { console.log(`>>> Rendu de ${total} images (${(total / FPS).toFixed(1)} s, ${format})`); last = p; }
      else if (step === 'images' && p > last) console.log(`ℹ Rendu ${last = p} %`);
      else if (step === 'montage') console.log('>>> Concaténation et mixage');
    } });
    const quotes = compile(ep).scenes.flatMap((s) => s.shots).filter((s) => s.card === 'quote').map((s) => s.source);
    fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ video: `${name}.mp4`, statut: 'a_valider', titre: ep.title, description: ep.description ?? '', sources: [...new Set(quotes)], hashtags: ep.hashtags ?? [] }, null, 2));
    console.log(`✔ Vidéo prête : ${path.basename(r.file)}`);
  }
} catch (e) { console.error(`✖ ${e.message}`); process.exitCode = 1; }
