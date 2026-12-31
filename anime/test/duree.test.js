import test from 'node:test';
import assert from 'node:assert/strict';
import { ecrire } from '../engine/ia.js';
const demande = async (o) => { const Q = []; globalThis.window = { claude: { use: async () => ({ json: async (q) => { Q.push(q); return { titre: 't', repliques: [{ voix: 'Une phrase.' }] }; } }) } }; await ecrire({ genre: 'idee', langue: 'fr', texte: 'x', suivi: () => {}, ...o }); return Q; };
test('30 et 45 secondes demandent un texte court, en une fois', async () => {
  const [a, ...r] = await demande({ minutes: .5 }); assert.equal(r.length, 0); assert.match(a, /environ 5 répliques/); assert.match(a, /environ 30 secondes : au plus 65 mots/);
  const [b] = await demande({ minutes: .75, langue: 'ar' }); assert.match(b, /environ 7 répliques/); assert.match(b, /environ 45 secondes : au plus 68 mots/);
});
test('un script reste entier, une citation n’est pas coupée, et les longues durées ne changent pas', async () => {
  assert.doesNotMatch((await demande({ minutes: .5, genre: 'script' }))[0], /mots en tout/); assert.match((await demande({ minutes: .5, genre: 'hadith' }))[0], /ne coupe jamais la citation/);
  assert.doesNotMatch((await demande({ minutes: 1 }))[0], /mots en tout/); assert.equal((await demande({ minutes: 6 })).length, 4);
});
