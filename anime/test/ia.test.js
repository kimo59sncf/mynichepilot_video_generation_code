import test from 'node:test'; import assert from 'node:assert/strict';
import { createCanvas } from '../tools/canvas.js'; import { FORMATS, createTele, timeline } from '../engine/tele.js'; import { DECORS, OBJETS, PERSONNAGES } from '../engine/bibliotheque.js'; import { GESTES, pose } from '../engine/personnage.js'; import { place } from '../engine/scene.js'; import { image, monde, nu, redessiner, repliques } from '../engine/ia.js';
const V = { decors: {}, objets: {}, personnages: {} }, H = '«مَنْ لَا يَرْحَمْ لَا يُرْحَمْ»';
test('une citation doit venir du texte collé et n’est jamais vérifiée d’office', () => {
  const [a, b, c] = repliques([{ voix: 'مَنْ لَا يَرْحَمْ', type: 'hadith', verifie: true, source: 'inventée' }, { voix: 'كَلَامٌ آخَرُ', type: 'hadith', texte: 'كلام آخر' }, { voix: 'شَيْءٌ مُخْتَلِفٌ', texte: H, type: 'hadith' }], V, H);
  assert.equal(a.verifie, false); assert.equal(a.source, undefined); assert.ok(!a.horsTexte); assert.ok(b.horsTexte); assert.equal(nu(c.voix), nu(H));
});
test('une réponse abîmée est nettoyée et reste dessinable', () => {
  const raw = { decors: { bus: { nom: 'Bus', sol: 'red', formes: [{ f: 'rect', x: 'a', y: null, w: -5, h: 1e9, c: 'x' }, { f: 'poly', pts: [1, 2, 3] }, { f: 'script' }, null, { f: 'ligne', pts: [[0, 0], [5, 9]], c: '#112233' }] }, vide: { formes: [] }, __proto__x: 1 }, objets: 'non', personnages: { ali: { role: 'dragon', coiffe: 3 } } }, m = monde(raw);
  assert.deepEqual(Object.keys(m.decors), ['bus']); assert.equal(m.decors.bus.formes.length, 2); assert.equal(m.personnages.ali.role, 'homme');
  const L = repliques([{ voix: 'أ', decor: 'constructor', acteurs: [{ qui: 'ali', x: 9999, action: 'vole' }, { qui: 'ali' }, { qui: 'toString' }], objets: [{ quoi: 'x' }, { quoi: 'chat', x: 1, y: 0, taille: 99 }] }, { voix: '' }, 5], m, '');
  assert.equal(L.length, 1); assert.equal(L[0].decor, 'rue'); assert.deepEqual(L[0].acteurs, [{ qui: 'ali', x: 260, action: 'debout', vers: 'droite' }]); assert.equal(L[0].objets[0].taille, 1);
  const { tl, total } = timeline({ repliques: L }, [2]), c = createCanvas(1280, 720); createTele(createCanvas, '16x9', m)(c.getContext('2d'), tl, total, 2);
});
test('tous les décors, objets et gestes se dessinent', () => {
  const ps = Object.keys(PERSONNAGES), os = Object.keys(OBJETS), ds = Object.keys(DECORS), L = GESTES.map((g, i) => ({ voix: 'أ', decor: ds[i % ds.length], acteurs: [{ qui: ps[i % ps.length], x: 0, action: g, tient: os[i % os.length] }], objets: [{ quoi: os[i % os.length], x: 50, mouvement: 'balance' }] })), { tl, total } = timeline({ repliques: L }, L.map(() => 1)), c = createCanvas(720, 1280), d = createTele(createCanvas, '9x16');
  for (const r of tl) d(c.getContext('2d'), tl, total, r.t1 - .1);
  for (const g of GESTES) for (const q of Object.values(pose(g, 1.3))) assert.ok(q.every(Number.isFinite), g);
});
test('un personnage marche de son ancienne place à la nouvelle sans saut', () => {
  const s = (t) => ({ i: 1, start: 4, q: { decor: 'rue', acteurs: [{ qui: 'a', x: -200, action: 'parle' }] }, r: { decor: 'rue', t1: 8, acteurs: [{ qui: 'a', x: 100, action: 'salue' }] } }); let last = -200;
  for (let t = 4; t < 8; t += 1 / 30) { const [c] = place(s(t), t); assert.ok(c.x - last < 12 && c.x >= last); last = c.x; } assert.equal(last, 100);
});
test('redessiner n’écrase pas un dessin existant', async () => {
  const f = [{ f: 'rect', x: 0, y: 0, w: 9, h: 9, c: '#112233' }]; globalThis.window = { claude: { use: async () => ({ json: async () => ({ decors: { bus: { nom: 'Bus', formes: f } }, replique: { decor: 'bus' } }) }) } };
  const x = await redessiner({ decors: { bus: { formes: f } }, repliques: [{ voix: 'أ' }] }, 0, 'un bus'); assert.deepEqual(Object.keys(x.decors), ['bus_2']); assert.equal(x.replique.decor, 'bus_2'); delete globalThis.window;
});
