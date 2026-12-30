// Bande son d'un épisode, écrite sur le disque.
import fs from 'node:fs';
import { mixSamples } from '../engine/sound.js';
import { readWav, writeWav } from './voice.js';
export { SOUNDS, AMBIENCES } from '../engine/sound.js';

export function mixEpisode(c, voices, file) {
  const out = mixSamples(c, Object.fromEntries(Object.entries(voices).map(([id, v]) => [id, readWav(v.file)])));
  const tmp = `${file}.${process.pid}.tmp`; writeWav(tmp, out); fs.renameSync(tmp, file);
}
