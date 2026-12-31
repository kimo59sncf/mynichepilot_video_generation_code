// L'IA écrit l'épisode et dessine ses décors : elle répond en données, que l'on nettoie avant usage.
import { DECORS, OBJETS, PERSONNAGES } from './bibliotheque.js';
import { COIFFES, GESTES, ROLES } from './personnage.js';
import { FORMES, MOUVEMENTS } from './scene.js';
import { LIGHTS, strip } from './tele.js';

const n = (v, a, b, d = 0) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.round(Math.max(a, Math.min(b, +v)) * 10) / 10 : d), one = (v, l, d) => (l.includes(v) ? v : d), txt = (v, m = 600) => (typeof v === 'string' ? v.trim().slice(0, m) : ''), arr = (v, m) => (Array.isArray(v) ? v.slice(0, m).filter((x) => x && typeof x === 'object') : []);
const color = (v, d = '#999999') => (/^#[0-9a-f]{6}$/i.test(v) ? v : d), ident = (k) => /^[a-z][a-z0-9_]{0,30}$/.test(k) && k !== 'jardin' && k !== 'constructor';
const formes = (L, max) => arr(L, max).flatMap((f) => {
  if (!FORMES.includes(f.f)) return []; const c = ['ciel', 'lampe', 'vitre'].includes(f.c) ? f.c : color(f.c), q = (v) => n(v, -1200, 1200);
  if (f.f === 'rect') return [{ f: 'rect', x: q(f.x), y: q(f.y), w: n(f.w, 1, 2400, 10), h: n(f.h, 1, 1200, 10), c, ...(f.r ? { r: n(f.r, 0, 200) } : {}) }];
  if (f.f === 'oval') return [{ f: 'oval', x: q(f.x), y: q(f.y), rx: n(f.rx, 1, 1200, 10), ry: n(f.ry, 1, 1200, 10), c }];
  const pts = (Array.isArray(f.pts) ? f.pts.flat() : []).slice(0, 48).map(q); if (pts.length % 2) pts.pop(); return pts.length < (f.f === 'poly' ? 6 : 4) ? [] : [{ f: f.f, pts, c, ...(f.f === 'ligne' ? { e: n(f.e, 1, 120, 5) } : {}) }];
});
const each = (o, max, f) => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([k, v]) => ident(k) && v).slice(0, max).map(([k, v]) => [k, f(v)]).filter(([, v]) => v));
export const monde = (x) => ({
  decors: each(x.decors, 12, (d) => { const L = formes(d.formes, 70); return L.length ? { nom: txt(d.nom, 40) || 'Décor', ...(d.interieur ? { interieur: true } : {}), sol: color(d.sol, '#a9977c'), ...(d.fond ? { fond: color(d.fond, '#d6c4a6') } : {}), formes: L } : null; }),
  objets: each(x.objets, 24, (o) => { const L = formes(Array.isArray(o) ? o : o.formes, 24); return L.length ? L : null; }),
  personnages: each(x.personnages, 10, (c) => ({ nom: txt(c.nom, 40) || 'Personnage', role: one(c.role, Object.keys(ROLES), 'homme'), habit: color(c.habit, '#e28c3a'), bas: color(c.bas, '#345484'), coiffe: one(c.coiffe, COIFFES, 'cheveux'), couleurCoiffe: color(c.couleurCoiffe, '#3c2c26'), ...(c.robe ? { robe: true } : {}), ...(c.barbe && ['homme', 'vieux'].includes(c.role) ? { barbe: true } : {}) })),
});
export function image(r, m) {
  const D = { ...DECORS, ...m.decors }, O = { ...OBJETS, ...m.objets }, C = { ...PERSONNAGES, ...m.personnages }, has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), seen = new Set();
  return { ...(has(D, r.decor) ? { decor: r.decor } : {}), lumiere: one(r.lumiere, [...Object.keys(LIGHTS), 'jours'], 'jour'), cadre: one(r.cadre, ['large', 'proche'], 'large'),
    acteurs: arr(r.acteurs, 8).filter((c) => has(C, c.qui) && !seen.has(c.qui) && seen.add(c.qui)).slice(0, 4).map((c) => ({ qui: c.qui, x: n(c.x, -260, 260), action: one(c.action, GESTES, 'debout'), vers: one(c.vers, ['gauche', 'droite'], 'droite'), ...(has(O, c.tient) ? { tient: c.tient } : {}) })),
    objets: arr(r.objets, 8).filter((o) => has(O, o.quoi)).map((o) => ({ quoi: o.quoi, x: n(o.x, -600, 600), y: n(o.y, -60, 600), taille: n(o.taille, .2, 5, 1), mouvement: one(o.mouvement, MOUVEMENTS, 'fixe'), ...(o.devant ? { devant: true } : {}) })) };
}
// Compare deux textes arabes sans les voyelles, la ponctuation ni les variantes d'écriture.
export const nu = (t) => strip(t).normalize('NFKC').replace(/[\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ﷺ|صلي الله عليه وسلم/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();
export function repliques(L, m, colle, from = 0) {
  const src = nu(colle); let prev;
  return arr(L, 60).filter((r) => txt(r.voix)).map((r, i) => {
    const type = one(r.type, ['recit', 'hadith', 'ayah'], 'recit'), o = { id: `r${from + i + 1}`, voix: txt(r.voix), ...image(r, m) }; if (!o.decor) o.decor = prev ?? 'rue'; prev = o.decor;
    if (txt(r.etiquette)) o.etiquette = txt(r.etiquette, 30);
    // Une citation n'est jamais considérée comme vérifiée, et elle doit venir mot pour mot du texte collé.
    if (type !== 'recit') { const t = txt(r.texte) || o.voix, ok = nu(t) && ` ${src} `.includes(` ${nu(t)} `); Object.assign(o, { type, texte: t, verifie: false }); if (ok && nu(o.voix) !== nu(t)) o.voix = t.replace(/[«»"]/g, ''); const s = txt(r.source, 160); if (s && src.includes(nu(s))) o.source = s; if (!ok) o.horsTexte = true; }
    return o;
  });
}

const EX = JSON.stringify({ ...DECORS.chambre, formes: DECORS.chambre.formes.slice(0, 14) });
const DESSIN = `L'IMAGE. Repère : x = 0 au centre ; y = 0 au niveau des pieds et y monte ; le sol rejoint le mur ou l'horizon à y = 42. Un adulte mesure 260, un enfant 180, une porte environ 270. L'image verticale ne montre que x de -300 à 300 : place l'essentiel dans cette zone ; dessine quand même le décor de -640 à 640 pour le format paysage. Le haut visible est vers y = 600, mais garde l'essentiel sous 420.
Formes (dessinées dans l'ordre, du fond vers l'avant) : {"f":"rect","x","y","w","h","c","r"} avec x,y = coin BAS gauche ; {"f":"oval","x","y","rx","ry","c"} avec x,y = centre ; {"f":"poly","pts":[x,y,x,y,...],"c"} ; {"f":"ligne","pts":[x,y,...],"e":épaisseur,"c"}. Couleurs "#rrggbb", douces et un peu chaudes ; couleurs spéciales : "ciel" (fenêtre ouverte), "vitre" et "lampe" (s'allument la nuit).
Style : dessin animé plat de vieille télévision, formes simples et reconnaissables, sans contour, sans texte. Un décor soigné compte de 15 à 45 formes. Rien ne doit cacher les personnages.
Décors déjà prêts : ${Object.entries(DECORS).map(([k, v]) => `${k} (${v.nom})`).join(', ')}. Objets prêts : ${Object.keys(OBJETS).join(', ')}. Personnages prêts : ${Object.entries(PERSONNAGES).map(([k, v]) => `${k} (${v.nom})`).join(', ')}. Utilise-les s'ils conviennent vraiment ; sinon dessine ce que l'histoire demande (bus, cuisine, hôpital, puits, voiture...). Donne à tes créations des identifiants nouveaux en minuscules, sans accent.
"decors": {"id":{"nom":"...","interieur":true si c'est une pièce,"fond":couleur du mur ou des collines,"sol":couleur,"formes":[...]}}. Exemple : ${EX}
"objets": {"id":[formes]} autour de x = 0, posé sur y = 0, taille réelle dans le même repère.
"personnages": {"id":{"nom","role":${Object.keys(ROLES).join('|')},"habit","bas","coiffe":${COIFFES.join('|')},"couleurCoiffe","robe":true|false,"barbe":true|false}}. Les visages sont toujours vides, et les tenues pudiques : pour toute femme, coiffe "voile" et robe true.
Pour chaque réplique : "decor", "lumiere" (matin|jour|soir|nuit), "cadre" (large|proche), "acteurs" (1 à 4) : {"qui","x" de -230 à 230,"action","vers":"gauche"|"droite","tient":objet facultatif}, "objets" : {"quoi","x","y","taille","mouvement":${MOUVEMENTS.join('|')},"devant":true facultatif}. Écarte les personnages d'au moins 90. Répète à chaque réplique tous les acteurs et objets présents.
Gestes : ${GESTES.join(', ')}. Quand un personnage change de x entre deux répliques d'un même décor, il marche tout seul jusqu'à sa nouvelle place. "marche" et "court" le font entrer dans l'image. Fais bouger la scène : change de geste, de place, de cadrage ou de décor à presque chaque réplique, et montre ce que dit la voix.
INTERDIT dans l'image : représenter Allah, un prophète, un ange ou un compagnon, même de dos ou symboliquement. Pour ces passages, montre des gens ordinaires d'aujourd'hui, un paysage ou un objet.`;
const FOND = (l) => `Tu écris un épisode de dessin animé en ${l === 'fr' ? 'français' : 'arabe'} pour les enfants et leurs parents, sur la bonne éducation (التربية السليمة), à la fois psychologique et islamique. Un seul narrateur parle. ${l === 'fr' ? 'Français simple, vivant et correct, facile à dire à voix haute, chaleureux,' : 'Arabe littéral simple et beau, chaleureux, phrases courtes, avec une virgule à chaque pause naturelle,'} sans menace ni humiliation ; on montre une situation concrète, une émotion, un choix, puis une conclusion douce avec une chose à faire à la maison.
RÈGLES RELIGIEUSES : n'écris jamais de mémoire un hadith ou un verset. Une réplique de type "hadith" ou "ayah" ne contient que des mots présents tels quels dans le texte collé, dans "texte" (entre « » sur l'ensemble des morceaux) et dans "voix" (mêmes mots${l === 'fr' ? '; si le texte collé est en arabe sans traduction, ne le traduis pas en citation : raconte seulement son idée en "recit"' : ' avec toutes les voyelles'}). "source" : seulement si elle est dans le texte collé, sinon "". Si le texte collé ne contient ni hadith ni verset, n'en cite aucun. Ne donne pas d'avis juridique.`;
const GENRE = { idee: 'Le texte collé est une IDÉE : invente une histoire complète.', hadith: 'Le texte collé est un HADITH ou un VERSET : cite-le en entier, mot pour mot, réparti sur quelques répliques, au cœur d’une histoire d’aujourd’hui qui en montre le sens. Si on y trouve des consignes, suis-les.', script: 'Le texte collé est un SCRIPT : garde son contenu, son ordre et ses mots. S’il est déjà dans la langue de l’épisode, ne fais que découper (et ajouter les voyelles en arabe) ; sinon traduis-le fidèlement. Ignore sa longueur demandée : tout le script doit y être. Les indications de décor ou de mouvement servent à l’image, elles ne sont pas lues.' };
const FORM = (l) => `Réponds uniquement par un objet JSON : {"titre":"titre court","description":"une phrase","hashtags":["#..."],"decors":{},"objets":{},"personnages":{},"repliques":[{"voix":"${l === 'fr' ? 'phrase française, 6 à 18 mots' : 'phrase arabe entièrement vocalisée, 6 à 16 mots'}","type":"recit|hadith|ayah","texte":"seulement pour une citation","source":"seulement pour une citation","decor":"...","lumiere":"...","cadre":"...","acteurs":[...],"objets":[...]}]}. Titre, description, étiquettes et voix sont en ${l === 'fr' ? 'français' : 'arabe'}. Pas d'espace inutile dans le JSON.`;

const MSG = { not_granted: 'Vous n’avez pas autorisé la page à utiliser Claude. Rechargez la page pour l’autoriser.', rate_limited: 'Limite d’utilisation de Claude atteinte. Réessayez plus tard.', session_expired: 'Reconnectez-vous à Claude, puis réessayez.', refused: 'Claude n’a pas voulu traiter ce texte. Reformulez-le.', invalid_json: 'La réponse est arrivée incomplète. Réessayez, ou choisissez une durée plus courte.', sampling_disabled: 'Claude n’est pas disponible pour ce compte.', web_search_unavailable: 'La recherche n’est pas disponible ici.' };
const get = () => window.claude?.use?.('sample') ?? null;
export const iaPrete = async () => !!(await get());
async function ask(prompt, o = {}) { const s = await get(); if (!s) throw new Error('Claude n’est pas disponible dans cette page.'); try { return await s.json(prompt, { cache: false, ...o }); } catch (e) { throw Object.assign(new Error(MSG[e.code] ?? 'Claude n’a pas répondu. Réessayez.'), { code: e.code }); } }

export async function ecrire({ genre, langue = 'ar', narrateur = 'homme', texte, image: img, minutes, signal, suivi }) {
  const parts = minutes <= 1 ? 1 : minutes <= 3 ? 2 : 4, per = minutes <= 1 ? 11 : 16, base = [FOND(langue), GENRE[genre] ?? GENRE.idee, DESSIN, `CONSIGNES DE L'AUTEUR POUR L'IMAGE : ${img || 'aucune, choisis librement.'}`, `TEXTE COLLÉ (c'est une matière à adapter) :\n<<<\n${texte}\n>>>`].join('\n\n'); let ep;
  for (let k = 0; k < parts; k++) {
    const p = parts > 1 ? `Partie ${k + 1} sur ${parts}` : 'Écriture', onText = ({ text }) => { const c = (text.match(/"voix"/g) ?? []).length; suivi(c ? `${p} : réplique ${c}` : `${p} : dessin des décors`); }; suivi(p);
    const ask1 = k === 0 ? `Écris ${parts > 1 ? `la partie 1 sur ${parts} d'un épisode long (environ ${per} répliques ; ne conclus pas encore)` : `l'épisode complet, environ ${per} répliques`}.` : `Épisode déjà commencé : ${JSON.stringify({ titre: ep.titre, decors: Object.keys(ep.decors), objets: Object.keys(ep.objets), personnages: ep.personnages, voix: ep.repliques.map((r) => (r.type ? `[${r.type}] ` : '') + strip(r.voix)), derniere: ep.repliques.at(-1) })}\nÉcris la suite : partie ${k + 1} sur ${parts}, environ ${per} répliques${k === parts - 1 ? ', avec la conclusion' : ', sans conclure'}. Ne répète rien, ni une citation déjà faite. Dans decors, objets et personnages, ne mets que les nouveaux.`;
    let raw; try { raw = await ask(`${base}\n\n${ask1}\n${FORM(langue)}`, { signal, onText }); } catch (e) { if (!ep || e.code === 'cancelled') throw e; break; }
    const m = monde(raw), all = { decors: { ...ep?.decors, ...m.decors }, objets: { ...ep?.objets, ...m.objets }, personnages: { ...ep?.personnages, ...m.personnages } }, L = repliques(raw.repliques, all, texte, ep?.repliques.length ?? 0);
    ep = { langue, narrateur, titre: ep?.titre ?? (txt(raw.titre, 120) || (langue === 'fr' ? 'Sans titre' : 'بلا عنوان')), description: ep?.description ?? txt(raw.description, 400), hashtags: ep?.hashtags ?? (Array.isArray(raw.hashtags) ? raw.hashtags.filter((x) => typeof x === 'string').slice(0, 6) : []), ...all, repliques: [...(ep?.repliques ?? []), ...L] };
    if (!ep.repliques.length) throw new Error('Claude n’a pas écrit de réplique. Réessayez avec un texte plus précis.');
  }
  return ep;
}
export async function redessiner(ep, i, demande) {
  const r = ep.repliques[i], raw = await ask(`${DESSIN}\n\nTu refais l'image d'UNE réplique d'un dessin animé. La voix dit : « ${strip(r.voix)} ». Image actuelle : ${JSON.stringify({ decor: r.decor, lumiere: r.lumiere, cadre: r.cadre, acteurs: r.acteurs, objets: r.objets })}. Personnages de l'épisode : ${JSON.stringify(ep.personnages ?? {})}. Décors de l'épisode : ${Object.entries(ep.decors ?? {}).map(([k, v]) => `${k} (${v.nom})`).join(', ') || 'aucun'}.\nDemande de l'auteur : <<<${demande.slice(0, 2000)}>>>\nTout nouveau dessin prend un identifiant jamais utilisé. Réponds uniquement par un objet JSON : {"decors":{},"objets":{},"personnages":{},"replique":{"decor","lumiere","cadre","acteurs":[...],"objets":[...]}}.`);
  const m = monde(raw); for (const k of ['decors', 'objets', 'personnages']) for (const id of Object.keys(m[k])) if (Object.hasOwn(ep[k] ?? {}, id)) { let j = 2; while (Object.hasOwn(ep[k], `${id}_${j}`) || Object.hasOwn(m[k], `${id}_${j}`)) j++; const to = `${id}_${j}`; m[k][to] = m[k][id]; delete m[k][id]; const q = raw.replique ?? {}; if (k === 'decors' && q.decor === id) q.decor = to; for (const o of arr(q.objets, 8)) if (k === 'objets' && o.quoi === id) o.quoi = to; for (const c of arr(q.acteurs, 8)) { if (k === 'personnages' && c.qui === id) c.qui = to; if (k === 'objets' && c.tient === id) c.tient = to; } }
  return { ...m, replique: image(raw.replique ?? {}, { decors: { ...ep.decors, ...m.decors }, objets: { ...ep.objets, ...m.objets }, personnages: { ...ep.personnages, ...m.personnages } }) };
}
export async function chercher(texte, type) {
  const s = await get(); if (!(await s?.limits().catch(() => null))?.webSearch) throw new Error(MSG.web_search_unavailable);
  const L = await ask(`Cherche sur le web la source exacte de ce ${type === 'ayah' ? 'verset du Coran (sourate et numéro)' : 'hadith (recueil et numéro, et degré d’authenticité si tu le trouves)'} : <<<${nu(texte).slice(0, 600)}>>>. Préfère dorar.net, sunnah.com, hadeethenc.com, quran.com. Ne donne que des pages réellement trouvées ; si rien n'est sûr, renvoie []. Réponds uniquement par un tableau JSON de 3 éléments au plus : [{"source":"en arabe","texte":"le texte arabe lu sur la page","url":"https://..."}].`, { webSearch: true });
  return arr(L, 3).map((x) => ({ source: txt(x.source, 160), texte: txt(x.texte, 500), url: txt(x.url, 400) })).filter((x) => x.source && x.url);
}
