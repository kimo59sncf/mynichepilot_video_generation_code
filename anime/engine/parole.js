// Texte tel qu'il est lu, et voix disponibles selon la langue.
export const LANGUES = { ar: 'Arabe', fr: 'Français' };
// natif : voix calculée dans la page ; edge : voix naturelle préparée à l'avance par tools/voix-naturelles.js
export const VOIX = {
  ar: { homme: { natif: { m: 'ar', pitch: 1, formant: 1 }, edge: 'ar-SA-HamedNeural', cle: 'hamed', rate: -8 }, femme: { natif: { m: 'ar', pitch: 1.5, formant: 1.14 }, edge: 'ar-SA-ZariyahNeural', cle: 'zariyah', rate: -8 } },
  fr: { homme: { natif: { m: 'fr_homme', pitch: 1, formant: 1 }, edge: 'fr-FR-HenriNeural', cle: 'henri', rate: -6 }, femme: { natif: { m: 'fr_femme', pitch: 1, formant: 1 }, edge: 'fr-FR-DeniseNeural', cle: 'denise', rate: -6 } },
};
// Voix naturelles au choix (ep.timbre). Sans choix, l'épisode garde sa voix d'origine.
const multi = (nom, note) => ({ nom, note, edge: `en-US-${nom}MultilingualNeural` });
export const TIMBRES = {
  ar: { homme: { brian: multi('Brian', 'posée et chaleureuse'), hamed: { nom: 'Hamed', note: 'arabe, solennelle', edge: 'ar-SA-HamedNeural' }, taim: { nom: 'Taim', note: 'arabe, vivante', edge: 'ar-JO-TaimNeural' } }, femme: { emma: multi('Emma', 'claire et naturelle'), zariyah: { nom: 'Zariyah', note: 'arabe, nette', edge: 'ar-SA-ZariyahNeural' }, salma: { nom: 'Salma', note: 'arabe, expressive', edge: 'ar-EG-SalmaNeural' } } },
  fr: { homme: { brian: multi('Brian', 'posée et chaleureuse'), henri: { nom: 'Henri', note: 'française, classique', edge: 'fr-FR-HenriNeural' } }, femme: { emma: multi('Emma', 'claire et naturelle'), denise: { nom: 'Denise', note: 'française, classique', edge: 'fr-FR-DeniseNeural' }, ava: multi('Ava', 'jeune et vive') } },
};
export const MEILLEURE = { homme: 'brian', femme: 'emma' }, EXEMPLE = { ar: 'مَرْحَبًا، هَذَا صَوْتِي. سَأَرْوِي لَكَ قِصَّةً جَمِيلَةً، فَهَلْ أَنْتَ مُسْتَعِدٌّ؟', fr: 'Bonjour, voici ma voix. Je vais vous raconter une belle histoire. Vous êtes prêt ?' };
const genre = (ep) => (ep?.narrateur === 'femme' ? 'femme' : 'homme');
export const langue = (ep) => (ep?.langue === 'fr' ? 'fr' : 'ar');
export function narrateur(ep) { const l = langue(ep), g = genre(ep), base = VOIX[l][g], T = TIMBRES[l][g], c = Object.hasOwn(T, ep?.timbre ?? '') ? ep.timbre : base.cle; return { ...base, ...T[c], cle: c, rate: l === 'ar' ? -8 : -4 }; }
// En arabe, on ne prononce pas la voyelle finale avant une pause (الوقف). Les citations gardent leur texte exact.
export function parle(t, l, cite = false) {
  if (l !== 'ar') return t.replace(/[«»]/g, '').replace(/\s+/g, ' ').trim();
  const fin = '(?=\\s*(?:[.،,؛:!؟…»"]|$))'; let x = t.replace(/[﴿﴾]/g, '').replace(new RegExp(`ة[\u064b-\u0652]*${fin}`, 'g'), 'هْ'); if (cite) return x;
  // Faute fréquente : « الْاخْتِيَار » se lit « الِاخْتِيَار » (deux lettres muettes de suite ne se prononcent pas).
  x = x.replace(/لْا(?=[\u0621-\u064a]\u0652)/g, 'لِا');
  return x.replace(new RegExp(`\u064b?ا\u064b?${fin}`, 'g'), (m) => (m.length > 1 ? 'ا' : m)).replace(new RegExp(`(\u0651?)[\u064c-\u0650](\u0651?)${fin}`, 'g'), (m, a, b) => (a || b ? '\u0651' : '\u0652'));
}
