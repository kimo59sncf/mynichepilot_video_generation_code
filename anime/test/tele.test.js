import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { createCanvas } from '../tools/canvas.js'; import { FORMATS, createTele, soundtrack, strip, timeline, validate } from '../engine/tele.js';
const EP = JSON.parse(fs.readFileSync(new URL('../../episodes/ghars_sadaqa.json', import.meta.url)));
test('l’épisode de MyNichePilot est accepté tel quel', () => assert.deepEqual(validate(EP), []));
test('une citation sans source vérifiée bloque', () => { for (const c of [{ source: '' }, { verifie: false }]) { const e = structuredClone(EP); Object.assign(e.repliques[5], c); assert.match(validate(e).join(), /Réplique 6/); } });
test('les deux formats se dessinent, du début à la fin', () => { const { tl, total } = timeline(EP, EP.repliques.map(() => 2)); for (const [f, [w, h]] of Object.entries(FORMATS)) { const c = createCanvas(w, h), d = createTele(createCanvas, f); for (const t of [0, total / 2, total - 0.05]) d(c.getContext('2d'), tl, total, t); } });
test('le son couvre l’épisode, même sans voix', () => { const { tl, total } = timeline(EP, []); const x = soundtrack(tl, total, []); assert.ok(Math.abs(x.length / 44100 - total) < 0.01); assert.ok(x.every((v) => Math.abs(v) <= 1)); });
test('le texte affiché perd voyelles et point final', () => assert.equal(strip('غَرَسَ شَجَرَةً.'), 'غرس شجرة'));
