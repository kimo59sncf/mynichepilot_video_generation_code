// Texte tel qu'il est lu, et voix disponibles selon la langue.
export const LANGUES = { ar: 'Arabe', fr: 'Français' };
// natif : voix calculée dans la page ; edge : voix naturelle préparée à l'avance par tools/voix-naturelles.js
export const VOIX = {
  ar: { homme: { natif: { m: 'ar', pitch: 1, formant: 1 }, edge: 'ar-SA-HamedNeural', cle: 'hamed', rate: -8 }, femme: { natif: { m: 'ar', pitch: 1.5, formant: 1.14 }, edge: 'ar-SA-ZariyahNeural', cle: 'zariyah', rate: -8 } },
  fr: { homme: { natif: { m: 'fr_homme', pitch: 1, formant: 1 }, edge: 'fr-FR-HenriNeural', cle: 'henri', rate: -6 }, femme: { natif: { m: 'fr_femme', pitch: 1, formant: 1 }, edge: 'fr-FR-DeniseNeural', cle: 'denise', rate: -6 } },
};
export const langue = (ep) => (ep?.langue === 'fr' ? 'fr' : 'ar'), narrateur = (ep) => VOIX[langue(ep)][ep?.narrateur === 'femme' ? 'femme' : 'homme'];
// En arabe, on ne prononce pas la voyelle finale avant une pause (الوقف). Les citations gardent leur texte exact.
export function parle(t, l, cite = false) {
  if (l !== 'ar') return t.replace(/[«»]/g, '').replace(/\s+/g, ' ').trim();
  const fin = '(?=\\s*(?:[.،,؛:!؟…»"]|$))'; let x = t.replace(/[﴿﴾]/g, '').replace(new RegExp(`ة[\u064b-\u0652]*${fin}`, 'g'), 'هْ'); if (cite) return x;
  return x.replace(new RegExp(`\u064b?ا\u064b?${fin}`, 'g'), (m) => (m.length > 1 ? 'ا' : m)).replace(new RegExp(`(\u0651?)[\u064c-\u0650](\u0651?)${fin}`, 'g'), (m, a, b) => (a || b ? '\u0651' : '\u0652'));
}
