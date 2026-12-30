import test from 'node:test'; import assert from 'node:assert/strict';
import { polish, shift } from '../engine/timbre.js'; import { lineKey } from '../enligne/cle.js';
const SR = 22050, tone = (f) => Float32Array.from({ length: SR }, (_, i) => { let y = 0; for (let h = 1; h < 8; h++) y += Math.sin(2 * Math.PI * f * h * i / SR) / h; return y * 0.2; });
const pitch = (x) => { let best = -1, L = 0; const a = SR >> 1; for (let l = 60; l < 200; l++) { let s = 0; for (let i = 0; i < 2000; i++) s += x[a + i] * x[a + i + l]; if (s > best) { best = s; L = l; } } return SR / L; };
test('la voix monte sans changer de durée', () => { const x = tone(120), y = shift(x, SR, 1.4, 1.2); assert.equal(y.length, x.length); assert.ok(Math.abs(pitch(y) / pitch(x) - 1.4) < 0.05, `${pitch(y) / pitch(x)}`); });
test('les silences sont coupés et un son vide est refusé', () => { const x = new Float32Array(SR * 3); x.set(tone(150), SR); const y = polish(x, SR); assert.ok(y.length < SR * 1.2 && y.length > SR * 0.9); assert.throws(() => polish(new Float32Array(SR), SR), /Aucun son/); });
test('la clé d’une réplique change avec le texte et le personnage', () => { const s = { who: 'adam', text: 'نعم' }; assert.equal(lineKey(s), lineKey({ ...s, emo: {} })); assert.notEqual(lineKey(s), lineKey({ ...s, who: 'salma' })); assert.notEqual(lineKey(s), lineKey({ ...s, text: 'لا' })); });
