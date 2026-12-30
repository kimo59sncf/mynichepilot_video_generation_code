// Voix Google Chirp 3 HD. La clé est ajoutée par le réseau de l'environnement, ou lue dans GOOGLE_TTS_KEY.
import fs from 'node:fs';
import path from 'node:path';
import { EPISODES } from './paths.js';

const URL_ = process.env.GOOGLE_TTS_URL ?? 'https://texttospeech.googleapis.com/v1/text:synthesize';
export const MONTHLY_LIMIT = 800_000; // Google offre 1 000 000 de caractères : on s'arrête avant.
const FILE = () => path.join(EPISODES, '.voix-google.json');
const month = () => new Date().toISOString().slice(0, 7);

export function usage() { try { const u = JSON.parse(fs.readFileSync(FILE(), 'utf8')); return u.month === month() ? u.chars : 0; } catch (e) { if (e.code === 'ENOENT') return 0; throw new Error('Le compteur de caractères Google est illisible. Vérifiez la consommation avant de continuer.'); } }
function count(n) {
  const chars = usage() + n;
  if (chars > MONTHLY_LIMIT) throw new Error(`Plafond de sécurité atteint : ${MONTHLY_LIMIT} caractères Google ce mois-ci. Aucune demande n’a été envoyée.`);
  fs.mkdirSync(EPISODES, { recursive: true }); fs.writeFileSync(FILE(), JSON.stringify({ month: month(), chars }));
}

export async function googleVoice(text, voice, rate, out) {
  count(text.length); // compté avant l'envoi : une demande perdue peut aussi être facturée
  const headers = { 'Content-Type': 'application/json; charset=utf-8' };
  if (process.env.GOOGLE_TTS_KEY) headers['X-Goog-Api-Key'] = process.env.GOOGLE_TTS_KEY;
  const r = await fetch(URL_, { method: 'POST', headers, signal: AbortSignal.timeout(60_000), body: JSON.stringify({ input: { text }, voice: { languageCode: 'ar-XA', name: `ar-XA-Chirp3-HD-${voice}` }, audioConfig: { audioEncoding: 'LINEAR16', sampleRateHertz: 24000, speakingRate: rate } }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.audioContent) throw new Error(`Google a refusé la voix (${r.status}) : ${j.error?.message ?? 'réponse vide'}`);
  fs.writeFileSync(out, Buffer.from(j.audioContent, 'base64'));
}
