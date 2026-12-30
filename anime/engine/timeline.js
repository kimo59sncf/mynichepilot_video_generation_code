// Scénario : contrôle et calcul des durées. Aucun accès à Node ni au navigateur.
export const FPS = 24;
export const BACKGROUNDS = ['living', 'bedroom', 'kitchen', 'park', 'sky', 'pattern'];
export const CARDS = ['title', 'quote', 'parents', 'end'];
const PAD = 0.5;
const ID = /^[a-z0-9][a-z0-9_-]{0,40}$/i;

export const strip = (t = '') => t.replace(/[\u064B-\u065F\u0670\u0640]/g, '');

export function validate(ep, cast) {
  const err = [];
  if (!ep || typeof ep !== 'object' || !Array.isArray(ep.scenes) || !ep.scenes.length) return ['Le scénario doit contenir au moins une scène.'];
  if (typeof ep.title !== 'string' || !ep.title.trim()) err.push('Le titre est vide.');
  const seen = new Set();
  const checkId = (id, what) => {
    if (typeof id !== 'string' || !ID.test(id)) return err.push(`${what} : identifiant invalide « ${id} ».`);
    if (seen.has(id)) err.push(`${what} : identifiant « ${id} » en double.`);
    seen.add(id);
  };
  for (const sc of ep.scenes) {
    checkId(sc?.id, 'Scène');
    const w = `Scène ${sc?.id}`;
    if (!BACKGROUNDS.includes(sc?.bg)) err.push(`${w} : décor inconnu « ${sc?.bg} ».`);
    for (const k of Object.keys(sc?.cast ?? {})) if (!cast[k]) err.push(`${w} : personnage inconnu « ${k} ».`);
    if (!Array.isArray(sc?.shots) || !sc.shots.length) { err.push(`${w} : aucun plan.`); continue; }
    for (const s of sc.shots) {
      checkId(s?.id, 'Plan');
      const p = `Plan ${s?.id}`;
      if (s.card && !CARDS.includes(s.card)) err.push(`${p} : carton inconnu « ${s.card} ».`);
      if (s.card === 'quote') {
        if (!s.source?.trim()) err.push(`${p} : une citation doit indiquer sa source.`);
        if (s.verifie !== true) err.push(`${p} : la citation n'a pas été vérifiée (« verifie »).`);
        if (s.who) err.push(`${p} : une citation religieuse ne doit pas avoir de voix.`);
        if (!s.text?.trim()) err.push(`${p} : citation vide.`);
      } else if (s.who) {
        if (!cast[s.who]) err.push(`${p} : personnage inconnu « ${s.who} ».`);
        if (typeof s.text !== 'string' || !s.text.trim()) err.push(`${p} : réplique vide.`);
      }
      if (!s.who && !(s.dur > 0 && s.dur <= 120)) err.push(`${p} : sans réplique, il faut une durée entre 0 et 120 s.`);
    }
  }
  return err;
}

// durations : { idDuPlan: secondes de voix }. Tout est arrondi à l'image près.
export function compile(ep, durations = {}) {
  const snap = (x) => Math.round(x * FPS) / FPS;
  let start = 0;
  const scenes = ep.scenes.map((sc) => {
    let t = 0;
    const shots = sc.shots.map((s) => {
      const voice = s.who ? durations[s.id] ?? Math.max(1, strip(s.text).length / 13) : 0;
      const dur = snap(s.who ? Math.max((s.lead ?? 0.15) + voice + (s.pad ?? PAD - 0.15), s.dur ?? 0) : s.dur);
      const out = { ...s, start: t, dur, lead: s.lead ?? 0.15, voice };
      t += dur;
      return out;
    });
    const res = { ...sc, shots, start, dur: t };
    start += t;
    return res;
  });
  return { ...ep, scenes, total: start };
}

export function srt(c) {
  const f = (x) => { const ms = Math.round(x * 1000), p = (n, l = 2) => String(n).padStart(l, '0');
    return `${p(Math.floor(ms / 36e5))}:${p(Math.floor(ms / 6e4) % 60)}:${p(Math.floor(ms / 1e3) % 60)},${p(ms % 1000, 3)}`; };
  let n = 0;
  return c.scenes.flatMap((sc) => sc.shots.filter((s) => s.who).map((s) => {
    const a = sc.start + s.start + s.lead;
    return `${++n}\n${f(a)} --> ${f(a + s.voice)}\n${strip(s.text)}\n`;
  })).join('\n');
}
