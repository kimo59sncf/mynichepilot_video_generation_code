import path from 'node:path';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { ROOT } from './paths.js';
export const FONT_FILES = [['Cairo', 'cairo', 700], ['Cairo', 'cairo', 900], ['Amiri', 'amiri', 700]].flatMap(([fam, p, w]) => ['arabic', 'latin'].map((s) => ({ fam, w, file: path.join(ROOT, 'node_modules/@fontsource', p, 'files', `${p}-${s}-${w}-normal.woff2`) })));
for (const f of FONT_FILES) if (!GlobalFonts.registerFromPath(f.file)) throw new Error(`Police illisible : ${f.file}. Lancez npm install.`);
export { createCanvas };
