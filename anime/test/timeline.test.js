import test from 'node:test';
import assert from 'node:assert/strict';
import { validate, compile, strip } from '../engine/timeline.js';

const cast = { adam: { name: 'آدم' }, salma: { name: 'سلمى' } };
const ep = (shots) => ({ id: 'x', title: 'ت', scenes: [{ id: 's1', bg: 'living', cast: { adam: { x: 500 } }, shots }] });

test('la durée d’un plan suit la voix, avec une marge', () => {
  const c = compile(ep([{ id: 'a', who: 'adam', text: 'مرحبا' }, { id: 'b', dur: 2 }]), { a: 3 });
  assert.equal(c.scenes[0].shots[0].dur, 3.5);
  assert.equal(c.scenes[0].shots[1].start, 3.5);
  assert.equal(c.total, 5.5);
});
test('un scénario correct ne produit aucune erreur', () => {
  assert.deepEqual(validate(ep([{ id: 'a', who: 'adam', text: 'مرحبا' }]), cast), []);
});
test('une citation sans source est refusée', () => {
  assert.match(validate(ep([{ id: 'q', card: 'quote', text: 'نص', dur: 5 }]), cast).join(), /source/);
});
test('une citation non vérifiée est refusée', () => {
  assert.match(validate(ep([{ id: 'q', card: 'quote', text: 'نص', source: 'مسلم', dur: 5 }]), cast).join(), /vérifiée/);
  assert.deepEqual(validate(ep([{ id: 'q', card: 'quote', text: 'نص', source: 'مسلم', verifie: true, dur: 5 }]), cast), []);
});
test('une citation ne peut pas être voisée', () => {
  assert.match(validate(ep([{ id: 'q', card: 'quote', text: 'نص', source: 'مسلم', who: 'adam', dur: 5 }]), cast).join(), /voix/);
});
test('les défauts de structure sont nommés', () => {
  const e = validate(ep([{ id: 'a', who: 'omar', text: 'x' }, { id: 'a' }, { id: '../b', dur: 1 }]), cast).join('\n');
  assert.match(e, /omar/); assert.match(e, /en double/); assert.match(e, /identifiant/);
  assert.match(validate(null, cast).join(), /scénario/);
  assert.match(validate(ep([{ id: 'a', who: 'adam', text: '  ' }]), cast).join(), /vide/);
});
test('les sous-titres retirent les voyelles brèves', () => assert.equal(strip('مَزْهَرِيَّةٌ'), 'مزهرية'));
