import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BUILD = process.env.STUDIO_BUILD ?? path.join(ROOT, 'build');
export const EPISODES = process.env.STUDIO_EPISODES ?? path.join(ROOT, 'episodes');
export const OUT = process.env.STUDIO_OUT ?? path.join(ROOT, 'out');
export const MODEL = path.join(ROOT, 'models', 'vits-piper-ar_JO-kareem-medium');
export const safeId = (id) => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,40}$/i.test(id);
export const epDir = (id) => { if (!safeId(id)) throw new Error('Identifiant d’épisode invalide.'); return path.join(EPISODES, id); };
