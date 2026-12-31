import test from 'node:test'; import assert from 'node:assert/strict'; import { langue, narrateur, parle } from '../engine/parole.js';
test('la pause arabe retire la dernière voyelle, sauf dans une citation', () => {
  assert.equal(parle('خَرَجَ يُوسُفُ مَعَ أَبِيهِ، ثُمَّ رَجَعَ.', 'ar'), 'خَرَجَ يُوسُفُ مَعَ أَبِيهْ، ثُمَّ رَجَعْ.'); assert.equal(parle('رَأَى قِطَّةً صَغِيرَةً.', 'ar'), 'رَأَى قِطَّةً صَغِيرَهْ.');
  assert.equal(parle('كَانَ جَمِيلًا.', 'ar'), 'كَانَ جَمِيلا.'); assert.equal(parle('فِيهِ حُبٌّ.', 'ar'), 'فِيهِ حُبّ.'); assert.equal(parle('لَا يُرْحَمُ', 'ar', true), 'لَا يُرْحَمُ');
});
test('les anciens épisodes restent en arabe avec la même voix', () => { assert.equal(langue({}), 'ar'); assert.equal(narrateur({}).cle, 'hamed'); assert.equal(narrateur({ langue: 'fr', narrateur: 'femme' }).edge, 'fr-FR-DeniseNeural'); assert.equal(parle('Il dit : « bravo »', 'fr'), 'Il dit : bravo'); });
