// Studio « Vieille télé » en ligne.
import { DECORS, OBJETS, PERSONNAGES } from './engine/bibliotheque.js';
import { GESTES } from './engine/personnage.js';
import { LANGUES, MEILLEURE, TIMBRES, langue, narrateur, parle } from './engine/parole.js';
import { PUBLICS, STYLE_AUTO, TONS, ecrire, redessiner, chercher, iaPrete } from './engine/ia.js';
import { AMBIANCES, VISUELS, charger3D, propre } from './engine/visuels.js';
import { ACTIONS, FORMATS, FPS, LIGHTS, PLANTS, ZOOMS, createTele, strip, timeline, validate } from './engine/tele.js';
import { STYLES, styleDe } from './engine/styles.js'; import { chargerVolume, libererVolume } from './engine/volume.js'; import { CAMERAS } from './engine/maquette.js';
import { SR, wavBytes } from './engine/sound.js';
import { hash, lineKey } from './cle.js';
import { ask, cache, caller, canvas, clearRec, dbCall, decode, encode, json, onStatus, recorded, recordings, save, saveRec, speak, status } from './commun.js';

const $ = (i) => document.getElementById(i), ctx = $('cv').getContext('2d'), audio = $('audio'), DEMO = 'ghars_sadaqa';
const FR = { matin: 'Matin', jour: 'Jour', soir: 'Coucher du soleil', nuit: 'Nuit', jours: 'Les jours défilent', rien: 'Pas de plante', pousse: 'Jeune pousse', fleur: 'Fleur', arbre: 'Arbre', repos: 'Au repos', marche: 'Marche', seme: 'Sème', arrose: 'Arrose', salue: 'Salue', reflechit: 'Réfléchit', large: 'Large', proche: 'Rapproché', plante: 'Sur la plante', recit: 'Récit', hadith: 'Hadith', ayah: 'Verset du Coran' };
let ep, prev, sel = 0, pos = 0, playing = false, dirty = false, timer, seq = 0, saving = Promise.resolve(), rec, film, draw, making = false;
onStatus((t) => { $('state').textContent = t; });
const show = (m) => { $('error').hidden = !m; $('error').textContent = m ?? ''; };
const guard = (f) => async (...a) => { try { await f(...a); } catch (e) { show(e.message); status(''); } };
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e ? (e[k] = v) : e.setAttribute(k, v); e.append(...kids.filter((x) => x != null)); return e; };
const field = (t, el) => h('label', {}, t, el), base = () => `tele/${ep.id}`;
const select = (opts, val, on, none) => { const s = h('select', {}, ...(none ? [h('option', { value: '' }, none)] : []), ...opts.map((o) => h('option', { value: o }, FR[o]))); s.value = val ?? ''; s.onchange = () => on(s.value || undefined); return s; };
const put = (o, k, v, again) => { if (v === undefined || v === '' || v === false) delete o[k]; else o[k] = v; changed(again); };
const box = (label, on, f) => { const c = h('input', { type: 'checkbox', checked: !!on }); c.onchange = () => f(c.checked); return h('label', { className: 'ck' }, c, label); };

// ---- épisodes
const ids = (e) => { for (const r of e.repliques) for (const o of r.objets ?? []) if (o.taille >= 5) o.taille = 1; /* ancienne erreur de l'IA */ const used = new Set(e.repliques.map((r) => r.id).filter(Boolean)); let n = 1; for (const r of e.repliques) if (!r.id) { while (used.has(`r${n}`)) n++; r.id = `r${n}`; used.add(r.id); } return e; };
const read = async (id) => { const s = await dbCall((db) => db.doc(`tele/${id}`).get()); if (s.exists) return ids(structuredClone(s.data())); if (id === DEMO) return ids(await json(`./${DEMO}.json`)); throw new Error('Cet épisode n’existe plus.'); };
const newId = () => { const s = new Set(ep.repliques.map((r) => r.id)); let n = 1; while (s.has(`r${n}`)) n++; return `r${n}`; };
async function flush() { clearTimeout(timer); if (dirty) { const id = ep.id, data = structuredClone(ep); dirty = false; const p = saving.catch(() => {}).then(() => dbCall((db) => db.doc(`tele/${id}`).set(data))); saving = p; try { await p; } catch (e) { dirty = true; throw e; } } }
function changed(again) { dirty = true; status('Modification en cours…'); list(); if (again) panel(); clearTimeout(timer); timer = setTimeout(guard(async () => { await flush(); await refresh(); }), 700); }

// ---- voix : une seule voix de synthèse par épisode, pour ne pas en changer au milieu
const mixer = caller('./son-worker.js'), mem = new Map(), ready = json('./voix/pretes/paquets.json').then((l) => new Set(l), () => new Set());
const keyOf = (e, r) => lineKey({ who: `${narrateur(e).cle}-${langue(e)}`, text: parle(r.voix, langue(e), cited(r)) }); // même calcul dans tools/voix-naturelles.js
const paquets = new Map(), octets = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer;
function paquet(n) { if (!paquets.has(n)) { const p = json(`./voix/pretes/${n}.json`); paquets.set(n, p); p.catch(() => paquets.delete(n)); } return paquets.get(n); }
function line(e, r, kind) {
  const N = narrateur(e).natif, text = parle(r.voix, langue(e), cited(r)), k = kind === 'edge' ? keyOf(e, r) : `k2-${lineKey({ who: JSON.stringify(N), text })}`; if (mem.has(k)) return mem.get(k);
  const p = (async () => { if (kind === 'edge') return decode(octets((await paquet(`voix-${narrateur(e).cle}`))[k])); const c = await cache(k); if (c) return c; const x = await speak({ text, v: N, speed: langue(e) === 'ar' ? .95 : 1 }); cache(k, x); return x; })();
  mem.set(k, p); p.catch(() => mem.delete(k)); return p;
}
async function prepare() {
  const e = structuredClone(ep), rs = await recordings(`tele/${e.id}`), L = e.repliques, R = await ready, rest = L.filter((r) => !rs[r.id] && r.voix?.trim()), kind = rest.every((r) => R.has(keyOf(e, r))) ? 'edge' : 'kareem'; let done = 0, err;
  const voices = await Promise.all(L.map(async (r) => { if (!rs[r.id] && !r.voix?.trim()) return null; try { return rs[r.id] ? await recorded(`tele/${e.id}`, r.id, rs[r.id]) : await line(e, r, kind); } catch (x) { err ??= x; return null; } finally { status(`Voix : ${++done} sur ${L.length}`); } }));
  const { tl, total } = timeline(e, voices.map((v) => v ? v.length / SR : undefined)), key = hash(JSON.stringify([tl, kind, L.map((r) => [r.voix, rs[r.id]?.v])]));
  if (prev?.key === key && prev.id === e.id) return prev;
  status('Mélange du son…'); const x = await mixer({ tl, total, voices });
  return { id: e.id, kind, provisoire: kind !== 'edge' && rest.length > 0, key, tl, total, x, mine: new Set(Object.keys(rs)), warning: err ? `Une partie des voix manque : ${err.message} Vous pouvez enregistrer la vôtre à la place.` : null };
}
async function refresh() {
  const n = ++seq, id = ep.id; await avecRelief(); const p = await prepare(); if (n !== seq || id !== ep.id) return;
  if (p !== prev) { pause(); if (prev?.url) URL.revokeObjectURL(prev.url); prev = p; p.url = URL.createObjectURL(new Blob([wavBytes(p.x)], { type: 'audio/wav' })); audio.src = p.url; if (film) { film = null; $('download').hidden = true; } }
  $('voixaide').hidden = !p.provisoire; show(p.warning); status(dirty ? 'Modification en cours…' : 'Enregistré'); $('seek').max = p.total; pos = Math.min(pos, p.total - .05); paint(); list(); if (!$('panel').contains(document.activeElement)) panel();
}

// ---- aperçu
const clock = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
function paint() { if (!prev) return; draw(ctx, prev.tl, prev.total, pos); $('seek').value = pos; $('time').textContent = `${clock(pos)} / ${clock(prev.total)}`; }
function frame() { const f = $('format').value, [w, h] = FORMATS[f]; Object.assign($('cv'), { width: w, height: h }); $('cv').classList.toggle('tall', h > w); rendre(); const l = []; draw = createTele(suivi(l), f, ep); rendre = () => l.forEach((c) => { c.width = c.height = 0; }); $('style').textContent = `Style : ${STYLES[styleDe(ep)].nom}. Changer`; $('voix').textContent = `Voix : ${narrateur(ep).nom}. Changer`; paint(); }
// Safari limite la mémoire des images : on libère celles d'un style avant d'en préparer un autre.
let rendre = () => {}; const suivi = (l) => (w, h) => { const c = canvas(w, h); l.push(c); return c; };
// ---- galerie : un exemple animé par style, ou la scène en cours dans chaque style
let vignettes = 0, pour = 'episode', vue = 'exemples', films; const petits = new Map();
const debout = () => $('format').value === '9x16', exemple = (k) => debout() ? `${k}-v` : k; // les exemples ont le format de la vidéo
const film1 = (k) => { if (!petits.has(k)) { const p = fetch(`./galerie/${k}.mp4`).then((r) => { if (!r.ok) throw new Error(); return r.blob(); }).then((b) => URL.createObjectURL(b)); petits.set(k, p); p.catch(() => petits.delete(k)); } return petits.get(k); };
function galerie(cible) { pour = cible; vue = 'exemples'; $('vues').hidden = cible !== 'episode'; if (!$('styledlg').open) $('styledlg').showModal(); $('styledlg').scrollTop = 0; styles(); }
async function styles() {
  pause(); films?.disconnect(); const n = ++vignettes, moi = vue === 'moi' && prev, actuel = pour === 'episode' ? styleDe(ep) : $('iastyle').value; $('vueex').setAttribute('aria-pressed', !moi); $('vuemoi').setAttribute('aria-pressed', !!moi);
  $('styleaide').textContent = pour === 'episode' ? 'Touchez un style pour l’appliquer à votre épisode. Le texte, les voix et les gestes ne changent pas.' : 'Touchez un style pour votre nouvel épisode.';
  const haut = debout(); $('styles').classList.toggle('debout', haut);
  const cards = Object.entries(STYLES).map(([k, s]) => { const c = moi ? h('canvas', { width: haut ? 360 : 640, height: haut ? 640 : 360 }) : h('video', { muted: true, loop: true, playsInline: true, preload: 'none', poster: `./galerie/${exemple(k)}.jpg` }), b = h('button', { onclick: () => habiller(k) }, c, h('strong', {}, s.nom), h('span', {}, `Pour : ${STYLE_AUTO[k]}`), h('em', {}, k === actuel ? 'Style actuel' : 'Choisir')); b.setAttribute('aria-pressed', k === actuel); return { k, c, b }; });
  const D3 = cards.filter((x) => STYLES[x.k].trois), D2 = cards.filter((x) => !STYLES[x.k].trois); $('styles').replaceChildren(h('h3', {}, 'Styles 3D'), ...D3.map((x) => x.b), h('h3', {}, 'Styles dessinés'), ...D2.map((x) => x.b));
  if (!moi) { // seuls les exemples visibles se chargent et tournent
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    films = new IntersectionObserver((L) => L.forEach(async (e) => { const c = e.target; c.vu = e.isIntersecting; if (!c.vu) return c.pause(); try { if (!c.src) c.src = await film1(exemple(cards.find((x) => x.c === c).k)); if (c.vu && n === vignettes) await c.play(); } catch { /* l'image fixe reste affichée */ } }), { threshold: .3 }); cards.forEach((x) => films.observe(x.c)); return;
  }
  const t = pos, tl = prev.tl, total = prev.total, e = ep; for (const { k, c } of cards) { await new Promise((ok) => setTimeout(ok, 15)); if (n !== vignettes || !$('styledlg').open) return; if (STYLES[k].trois) await chargerVolume(); if (n !== vignettes) return; const l = []; createTele(suivi(l), haut ? '9x16' : '16x9', { ...e, style: k })(c.getContext('2d'), tl, total, t); l.forEach((x) => { x.width = x.height = 0; }); }
}
$('vueex').onclick = () => { vue = 'exemples'; styles(); }; $('vuemoi').onclick = () => { vue = 'moi'; styles(); }; $('styledlg').onclose = () => { vignettes++; films?.disconnect(); $('styles').replaceChildren(); };
function habiller(k) { $('styledlg').close(); if (pour === 'nouveau') { $('iastyle').value = k; return; } if (styleDe(ep) === k) return; if (k === 'tele') delete ep.style; else ep.style = k; film = null; $('download').hidden = true; if (STYLES[k].trois) avecRelief().then(paint); else libererVolume(); frame(); changed(true); }
$('style').onclick = $('galerie').onclick = () => galerie('episode'); $('iagenre').onchange = () => { $('iaduscript').hidden = $('iagenre').value !== 'script'; }; $('iagalerie').onclick = () => galerie('nouveau'); $('stylefermer').onclick = () => $('styledlg').close();
for (const [id, o] of [['iapublic', PUBLICS], ['iaton', TONS]]) $(id).append(...Object.entries(o).map(([k, v]) => h('option', { value: k }, v)));
// Les images en relief se chargent seulement quand l'épisode en contient.
let relief; const avecRelief = async () => { if (STYLES[styleDe(ep)].trois && !await chargerVolume()) $('styleaide3d').hidden = false; else $('styleaide3d').hidden = true; if (ep.repliques.some((r) => r.visuel) && !relief) { relief = true; await charger3D(); } };
for (const [nom, d3] of [['Styles 3D', true], ['Styles dessinés', false]]) $('iastyle').append(h('optgroup', { label: nom }, ...Object.entries(STYLES).filter(([, s]) => !!s.trois === d3).map(([k, s]) => h('option', { value: k }, s.nom))));
function loop() { if (!playing) return; pos = Math.min(audio.currentTime, prev.total - .05); paint(); requestAnimationFrame(loop); }
function pause() { playing = false; audio.pause(); $('play').textContent = 'Lire'; }
$('play').onclick = guard(async () => { if (playing) return pause(); if (!prev) return; if (pos > prev.total - .2) pos = 0; audio.currentTime = pos; await audio.play(); playing = true; $('play').textContent = 'Pause'; loop(); });
audio.onended = pause; $('seek').oninput = () => { pos = +$('seek').value; if (playing) audio.currentTime = pos; paint(); }; $('format').onchange = frame;

const QUI = { homme: 'Voix d’homme', femme: 'Voix de femme' }, essai = new Audio(); let ecoute;
// ---- choix de la voix : un extrait à écouter pour chacune
function voix() {
  pause(); const l = langue(ep), N = narrateur(ep), g0 = ep.narrateur === 'femme' ? 'femme' : 'homme', B = []; if (!$('voixdlg').open) $('voixdlg').showModal();
  const fini = () => { ecoute = null; B.forEach((b) => { b.textContent = 'Écouter'; }); }; essai.onended = fini;
  $('timbres').replaceChildren(...Object.entries(TIMBRES[l]).flatMap(([g, T]) => [h('h3', {}, QUI[g]), ...Object.entries(T).map(([k, v]) => {
    const b = h('button', { onclick: async () => { const s = `${k}-${l}`; essai.pause(); if (ecoute === s) return fini(); fini(); ecoute = s; b.textContent = 'Arrêter'; try { essai.src = `data:audio/mpeg;base64,${(await paquet('exemples'))[s]}`; if (ecoute === s) await essai.play(); } catch { if (ecoute === s) { fini(); b.textContent = 'Réessayer'; } } } }, 'Écouter'), moi = N.cle === k && g === g0; B.push(b);
    const c = h('button', { onclick: () => { ep.narrateur = g; ep.timbre = k; $('voixdlg').close(); frame(); changed(true); } }, moi ? 'Choisie' : 'Choisir'); c.setAttribute('aria-pressed', moi);
    return h('div', { className: 'timbre' }, h('p', {}, h('strong', {}, v.nom), h('small', {}, `Voix ${v.note}${MEILLEURE[g] === k ? '. Conseillée' : ''}`)), b, c); })]));
}
$('voix').onclick = voix; $('voixfermer').onclick = () => $('voixdlg').close(); $('voixdlg').onclose = () => { essai.pause(); ecoute = null; };
async function supprimer() {
  const id = ep.id; if (!await ask('Supprimer cet épisode et ses enregistrements ?')) return; clearTimeout(timer); dirty = false; await saving.catch(() => {});
  const b = `tele/${id}`, all = await recordings(b); for (const [k, v] of Object.entries(all)) { await clearRec(b, k, v); await dbCall((db) => db.doc(`${b}/voix/${k}`).delete()); } await dbCall((db) => db.doc(b).delete()); const l = await episodes(); await open(l[0].id);
}
// ---- liste et réglages
function choose(i) { sel = i; const r = prev?.tl[i]; if (r) { pause(); pos = (r.t0 + r.t1) / 2; paint(); } list(); panel(); if (matchMedia('(max-width:1000px)').matches) $('panel').scrollIntoView({ block: 'start' }); }
const cited = (r) => ['hadith', 'ayah'].includes(r.type);
function list() { $('list').replaceChildren(...ep.repliques.map((r, i) => { const b = h('button', { className: `shot${cited(r) ? ' cite' : ''}${cited(r) && !(r.source && r.verifie) ? ' bad' : ''}`, dir: langue(ep) === 'fr' ? 'ltr' : 'rtl', onclick: () => choose(i) }, r.texte || strip(r.voix) || '…', h('i', { dir: 'ltr' }, [cited(r) ? FR[r.type] : null, ...(decorOf(i) === 'jardin' && !r.visuel ? (r.actions ?? []).map((a) => FR[a]) : [nomImage(i)])].filter(Boolean).join(', ') || 'Récit')); b.setAttribute('aria-current', sel === i); return b; })); }
const area = (o, k, label, rows = 3) => { const e = h('textarea', { rows, dir: 'auto', lang: langue(ep), value: o[k] ?? '' }); e.oninput = () => put(o, k, e.value); return field(label, e); };
function panel() {
  const P = $('panel'), r = ep.repliques[sel];
  if (!r) return P.replaceChildren(h('h2', {}, 'Titre et description'), area(ep, 'titre', 'Titre', 2), h('div', { className: 'deux' }, field('Langue', choix(LANGUES, langue(ep), (v) => { ep.langue = v; frame(); changed(true); })), field('Voix', h('button', { onclick: () => voix() }, `${narrateur(ep).nom}. Changer`))), h('p', { className: 'hint' }, 'La langue change la voix et l’affichage. Elle ne traduit pas le texte. Voix françaises provisoires de la page : SIWIS (CC BY 4.0) et UPMC Pierre (CC BY-SA 4.0).'), area(ep, 'description', 'Description pour la publication'), h('p', { className: 'hint' }, 'Les épisodes au jardin peuvent aussi être produits par MyNichePilot : déposez le fichier dans son dossier « episodes ». Les autres décors n’existent qu’ici.'), h('button', { onclick: guard(() => save(`${ep.id}.json`, JSON.stringify(ep, null, 2))) }, 'Télécharger le scénario'), h('h2', {}, 'Supprimer'), h('button', { className: 'quiet', disabled: ep.id === DEMO, onclick: guard(supprimer) }, 'Supprimer cet épisode'));
  const L = ep.repliques, move = (d) => () => { L.splice(sel, 1); sel += d; L.splice(sel, 0, r); changed(true); }, acts = r.actions ?? [];
  const setAct = (i) => (v) => { const a = [...acts]; if (v) a[i] = v; else a.splice(i, 1); put(r, 'actions', a.filter(Boolean).length ? a.filter(Boolean) : undefined, true); };
  const voix = area(r, 'voix', 'Texte de la réplique'), ta = voix.querySelector('textarea'); const redo = () => { delete r.verifie; const c = P.querySelector('#verif input'); if (c) c.checked = false; };
  ta.oninput = () => { if (!cited(r)) delete r.texte; redo(); put(r, 'voix', ta.value); if (!r.voix) r.voix = ''; };
  const out = [h('h2', {}, `Réplique ${sel + 1}`), field('Type', select(['recit', 'hadith', 'ayah'], r.type ?? 'recit', (v) => { if (v === 'recit') { delete r.source; delete r.verifie; } put(r, 'type', v === 'recit' ? undefined : v, true); })), voix, h('p', { className: 'hint' }, langue(ep) === 'fr' ? 'La virgule fait une pause courte, le point une pause longue.' : 'Ajoutez les voyelles (تشكيل) pour une meilleure lecture. Elles sont retirées du texte affiché.')];
  if (cited(r)) { const c = box('Texte et source vérifiés', r.verifie, (v) => put(r, 'verifie', v)); c.id = 'verif'; const both = [area(r, 'texte', 'Texte affiché, avec les guillemets «»', 3), area(r, 'source', 'Source exacte (recueil et numéro)', 2)]; for (const b of both) { const e = b.querySelector('textarea'), f = e.oninput; e.oninput = () => { delete r.horsTexte; redo(); f(); }; } if (r.horsTexte) out.push(h('p', { role: 'alert' }, 'Attention : ce passage ne figure pas mot pour mot dans le texte que vous avez collé.')); out.push(...both, trouver(r), c, h('p', { className: 'hint' }, 'Sans source vérifiée, la vidéo ne peut pas être fabriquée. Cette citation sera lue par la voix choisie ci-dessous.')); }
  const mine = prev?.id === ep.id && prev.mine.has(r.id);
  const send = guard(async (blob) => { status('Nettoyage de l’enregistrement…'); const b = base(); await flush(); await saveRec(b, r.id, blob); await refresh(); panel(); });
  const m = h('button', {}, rec ? 'Arrêter' : 'Enregistrer ma voix'); m.onclick = guard(async () => { if (rec) return rec.stop(); pause(); let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { throw new Error('Micro inaccessible. Autorisez-le, ouvrez la page dans Safari ou Chrome, ou importez un fichier audio.'); } const a = []; rec = new MediaRecorder(st); rec.ondataavailable = (e) => a.push(e.data); rec.onstop = () => { st.getTracks().forEach((t) => t.stop()); rec = null; m.textContent = 'Enregistrer ma voix'; send(new Blob(a)); }; rec.start(); m.textContent = 'Arrêter'; });
  const file = h('input', { type: 'file', accept: 'audio/*' }); file.onchange = () => file.files[0] && send(file.files[0]);
  out.push(h('fieldset', {}, h('legend', {}, 'Voix'), h('p', { className: 'hint' }, mine ? 'Votre enregistrement est utilisé.' : prev?.kind === 'edge' ? 'Voix naturelle.' : 'Voix provisoire de la page.'), h('div', { className: 'row' }, m, mine ? h('button', { className: 'quiet', onclick: guard(async () => { if (!await ask('Supprimer votre enregistrement ?')) return; const b = base(), all = await recordings(b), old = all[r.id]; await dbCall((db) => db.doc(`${b}/voix/${r.id}`).delete()); delete all[r.id]; clearRec(b, r.id, old).catch(() => {}); await refresh(); panel(); }) }, 'Supprimer') : null), field('Ou importer un fichier audio', file)));
  const jour = h('input', { type: 'number', min: 0, max: 9999, value: r.jour ?? '' }); jour.oninput = () => put(r, 'jour', jour.value === '' ? undefined : +jour.value); const same = 'Comme avant';
  const et = h('input', { dir: 'auto', value: r.etiquette ?? '', placeholder: langue(ep) === 'fr' ? 'Des années plus tard' : 'بعد سنين' }); et.oninput = () => put(r, 'etiquette', et.value);
  const ici = decorOf(sel), sceneBox = scene(r, ici);
  out.push(ici !== 'jardin' || r.visuel ? sceneBox : h('fieldset', {}, h('legend', {}, 'Image'), sceneBox, h('div', { className: 'deux' }, field('Geste', select(ACTIONS, acts[0], setAct(0), 'Au repos')), field('Puis', select(ACTIONS, acts[1], setAct(1), 'Rien')), field('Lumière', select([...Object.keys(LIGHTS), 'jours'], r.lumiere, (v) => put(r, 'lumiere', v), same)), field('Plante', select(Object.keys(PLANTS), r.plante, (v) => put(r, 'plante', v), same)), field('Cadrage', select(Object.keys(ZOOMS), r.cadre, (v) => put(r, 'cadre', v), same)), field('Compteur de jours', jour)), field('Étiquette en haut', et), box('Des oiseaux arrivent', r.oiseaux, (v) => put(r, 'oiseaux', v))));
  out.push(h('div', { className: 'row' }, h('button', { disabled: sel === 0, onclick: move(-1) }, 'Monter'), h('button', { disabled: sel === L.length - 1, onclick: move(1) }, 'Descendre'), h('button', { onclick: () => add(sel + 1) }, 'Ajouter après'), h('button', { className: 'quiet', disabled: L.length < 2, onclick: async () => { if (await ask('Supprimer cette réplique ?')) { L.splice(L.indexOf(r), 1); sel = Math.min(sel, L.length - 1); changed(true); } } }, 'Supprimer')));
  P.replaceChildren(...out);
}
// ---- image d'une réplique dans un décor libre
const GFR = { debout: 'Debout', marche: 'Arrive en marchant', court: 'Arrive en courant', parle: 'Parle', ecoute: 'Écoute', salue: 'Salue', montre: 'Montre du doigt', donne: 'Donne', porte: 'Porte', lit: 'Lit', mange: 'Mange', assis: 'Assis par terre', chaise: 'Assis sur une chaise', reflechit: 'Réfléchit', regard_baisse: 'Baisse le regard', triste: 'Triste', pleure: 'Pleure', console: 'Console', aide: 'Aide', ramasse: 'Ramasse', content: 'Content', prie: 'Prie debout', ruku: 'S’incline', sujud: 'Se prosterne', doua: 'Fait une invocation', dort: 'Dort' };
const last = (i, k) => { for (; i >= 0; i--) if (ep.repliques[i][k] !== undefined) return ep.repliques[i][k]; };
const decorOf = (i) => last(i, 'decor') ?? 'jardin', noms = (own, lib) => ({ ...Object.fromEntries(Object.entries(lib).map(([k, v]) => [k, v.nom ?? k])), ...Object.fromEntries(Object.entries(own ?? {}).map(([k, v]) => [k, v.nom ?? k])) });
const nomDecor = (id) => id === 'jardin' ? 'Jardin' : noms(ep.decors, DECORS)[id] ?? id, nomImage = (i) => (ep.repliques[i].visuel ? VISUELS[ep.repliques[i].visuel.type] : nomDecor(decorOf(i)));
const choix = (o, val, on, none) => { const s = h('select', {}, ...(none ? [h('option', { value: '' }, none)] : []), ...Object.entries(o).map(([k, v]) => h('option', { value: k }, v))); s.value = val ?? ''; s.onchange = () => on(s.value || undefined); return s; };
function scene(r, ici) {
  const own = (k) => { r[k] ??= structuredClone(last(sel, k) ?? []); return r[k]; }, act = last(sel, 'acteurs') ?? [], obj = last(sel, 'objets') ?? [], who = noms(ep.personnages, PERSONNAGES), things = noms(null, OBJETS); for (const [k] of Object.entries(ep.objets ?? {})) things[k] = k.replaceAll('_', ' ');
  const D = field('Décor', choix({ jardin: 'Jardin', ...noms(ep.decors, DECORS) }, ici, (v) => { const old = last(sel, 'acteurs'); r.decor = v; if (v !== 'jardin' && !old?.length) r.acteurs = [{ qui: 'homme', x: 0, action: 'debout', vers: 'droite' }]; changed(true); }));
  const t = h('textarea', { rows: 2, placeholder: 'Ex. : la nuit, dans un bus, le garçon laisse sa place à un vieil homme' }), go = h('button', {}, 'Redessiner avec l’IA');
  go.onclick = guard(async () => { if (!t.value.trim()) return t.focus(); go.disabled = true; go.textContent = 'Claude dessine…'; const cible = ep, id = r.id; try { const x = await redessiner(cible, cible.repliques.indexOf(r), t.value); if (ep !== cible || !cible.repliques.some((q) => q.id === id)) return; const suite = ep.repliques[ep.repliques.indexOf(r) + 1]; if (suite) for (const k of ['decor', 'acteurs', 'objets', 'lumiere', 'cadre']) { const v = last(ep.repliques.indexOf(r), k); suite[k] ??= structuredClone(v ?? { decor: 'jardin', acteurs: [], objets: [], lumiere: 'matin', cadre: 'large' }[k]); }
    for (const k of ['decors', 'objets', 'personnages']) ep[k] = { ...ep[k], ...x[k] }; for (const k of ['decor', 'acteurs', 'objets', 'lumiere', 'cadre']) if (x.replique[k] !== undefined) r[k] = x.replique[k]; for (const k of ['visuel', 'chiffresAVoir']) if (x[k]) r[k] = x[k]; else delete r[k]; frame(); changed(true); await flush(); await refresh(); } finally { go.disabled = false; go.textContent = 'Redessiner avec l’IA'; } });
  const ia = [field('Décrivez l’image voulue', t), go];
  const V = field('À l’écran', choix(VISUELS, r.visuel?.type, (k) => { if (k) r.visuel = { ...structuredClone(MODELES[k]), ...(r.visuel?.ambiance ? { ambiance: r.visuel.ambiance } : {}) }; else delete r.visuel; delete r.chiffresAVoir; changed(true); }, 'Une scène avec personnages'));
  if (r.visuel) return h('fieldset', {}, h('legend', {}, 'Image'), ...ia, V, ...explication(r));
  const cam = STYLES[styleDe(ep)].trois?.riche ? [field('Caméra', choix(CAMERAS, r.camera, (v) => put(r, 'camera', v), 'Choisie pour vous'))] : [];
  if (ici === 'jardin') return h('div', {}, V, D, ...cam, ...ia);
  const num = (o, k, label, a, b, step = 10) => { const e = h('input', { type: 'range', min: a, max: b, step, value: o[k] ?? 0 }); e.oninput = () => { o[k] = +e.value; changed(); }; return field(label, e); };
  const A = act.map((_, i) => { const c = () => own('acteurs')[i], v = act[i]; const x = h('input', { type: 'range', min: -260, max: 260, step: 10, value: v.x }); x.oninput = () => { c().x = +x.value; changed(); };
    return h('div', { className: 'carte' }, h('div', { className: 'deux' }, field('Personnage', choix(who, v.qui, (q) => { c().qui = q; changed(); })), field('Geste', choix(GFR, v.action, (q) => { c().action = q; changed(); })), field('Tourné vers', choix({ droite: 'La droite', gauche: 'La gauche' }, v.vers ?? 'droite', (q) => { c().vers = q; changed(); })), field('Tient', choix(things, v.tient, (q) => { if (q) c().tient = q; else delete c().tient; changed(); }, 'Rien'))), field('Position', x), h('button', { className: 'quiet', onclick: () => { own('acteurs').splice(i, 1); changed(true); } }, 'Retirer')); });
  const B = obj.map((v, i) => { const c = () => own('objets')[i], x = h('input', { type: 'range', min: -300, max: 300, step: 10, value: v.x }); x.oninput = () => { c().x = +x.value; changed(); }; return h('div', { className: 'carte' }, field('Objet', choix(things, v.quoi, (q) => { c().quoi = q; changed(); })), field('Position', x), h('button', { className: 'quiet', onclick: () => { own('objets').splice(i, 1); changed(true); } }, 'Retirer')); });
  return h('fieldset', {}, h('legend', {}, 'Image'), ...ia, V, D, h('div', { className: 'deux' }, field('Lumière', select([...Object.keys(LIGHTS), 'jours'], r.lumiere, (v) => put(r, 'lumiere', v), 'Comme avant')), field('Cadrage', choix({ large: 'Large', proche: 'Rapproché' }, r.cadre, (v) => put(r, 'cadre', v), 'Comme avant')), ...cam), ...A, h('button', { disabled: act.length > 3, onclick: () => { own('acteurs').push({ qui: Object.keys(who).find((k) => !act.some((a) => a.qui === k)), x: 120, action: 'debout', vers: 'gauche' }); changed(true); } }, 'Ajouter un personnage'), ...B, h('button', { disabled: obj.length > 7, onclick: () => { own('objets').push({ quoi: 'ballon', x: 0, y: 0 }); changed(true); } }, 'Ajouter un objet'));
}
// ---- images d'explication : une ligne par donnée
const MODELES = { barres: { type: 'barres', titre: 'Titre', donnees: [{ nom: 'A', valeur: 3 }, { nom: 'B', valeur: 5 }] }, courbe: { type: 'courbe', titre: 'Titre', donnees: [{ nom: '1', valeur: 2 }, { nom: '2', valeur: 3 }, { nom: '3', valeur: 5 }] }, parts: { type: 'parts', titre: 'Titre', donnees: [{ nom: 'A', valeur: 60 }, { nom: 'B', valeur: 40 }] }, carte: { type: 'carte', titre: 'Titre', donnees: [{ nom: 'Paris', lat: 48.9, lon: 2.4 }, { nom: 'Istanbul', lat: 41, lon: 29 }], trajet: true }, chiffre: { type: 'chiffre', titre: 'Ce que ce nombre mesure', valeur: 100 }, dates: { type: 'dates', titre: 'Titre', donnees: [{ nom: '1', texte: 'Début' }, { nom: '2', texte: 'Fin' }] }, phrase: { type: 'phrase', titre: 'Votre phrase' } };
const nombre = (s) => { const x = String(s ?? '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace('٫', '.').replace(/[\s\u00a0\u202f٬]/g, '').replace(',', '.'); return x && Number.isFinite(+x) ? +x : null; };
const enLignes = (v) => (v.donnees ?? []).map((d) => (v.type === 'carte' ? `${d.nom} | ${d.lat} | ${d.lon}` : `${d.nom} | ${v.type === 'dates' ? d.texte : d.valeur}`)).join('\n');
const deLignes = (v, s) => s.split('\n').filter((l) => l.trim()).map((l) => { const [nom, b, c] = l.split('|').map((x) => x.trim()); return v.type === 'carte' ? { nom, lat: nombre(b), lon: nombre(c) } : v.type === 'dates' ? { nom, texte: b ?? '' } : { nom, valeur: nombre(b) }; });
function explication(r) {
  const v = r.visuel, err = h('p', { className: 'hint', role: 'status' }), poser = (o) => { const n = propre({ ...r.visuel, ...o }); err.textContent = n ? '' : 'Pas encore complet : l’image précédente reste affichée.'; if (n) { r.visuel = n; delete r.chiffresAVoir; changed(); } }, champ = (k, label, val = v[k] ?? '') => { const e = h('input', { dir: 'auto', value: val }); e.oninput = () => poser({ [k]: k === 'valeur' ? nombre(e.value) : e.value }); return field(label, e); };
  const out = [champ('titre', v.type === 'phrase' ? 'Phrase' : 'Titre')]; if (v.type === 'chiffre') out.push(champ('valeur', 'Nombre')); if (['chiffre', 'barres', 'courbe', 'parts'].includes(v.type)) out.push(champ('unite', 'Unité (facultatif)'));
  if (v.donnees) { const t = h('textarea', { rows: Math.min(8, v.donnees.length + 1), dir: 'auto', value: enLignes(v) }); t.oninput = () => poser({ donnees: deLignes(v, t.value) }); out.push(field({ carte: 'Lieux, un par ligne : nom | latitude | longitude', dates: 'Dates, une par ligne : date | texte' }[v.type] ?? 'Données, une par ligne : nom | nombre', t)); }
  if (v.type === 'carte') out.push(box('Relier les lieux par un trajet', v.trajet, (x) => poser({ trajet: x }))); out.push(field('Ambiance', choix(AMBIANCES, v.ambiance, (x) => poser({ ambiance: x }), 'Selon le style'))); if (r.chiffresAVoir) out.push(h('p', { role: 'alert' }, 'À vérifier : certains nombres ne viennent pas de votre texte.')); return [...out, err];
}
function trouver(r) {
  const box = h('p', { className: 'hint' }), b = h('button', {}, 'Chercher la source');
  b.onclick = guard(async () => { if (!(r.texte || r.voix)?.trim()) return; b.disabled = true; box.textContent = 'Recherche en cours…'; try { const f = await chercher(r.texte || r.voix, r.type); box.replaceChildren(); for (const x of f) { box.append(h('span', { dir: 'auto' }, `${x.source} : ${x.texte} `)); if (/^https:\/\//.test(x.url)) box.append(h('a', { href: x.url, target: '_blank', rel: 'noopener' }, 'Ouvrir la page')); box.append(h('br')); } box.append(f.length ? 'Comparez le texte sur la page, recopiez la source, puis cochez la case.' : 'Aucune source sûre trouvée. N’utilisez pas ce texte sans avis compétent.'); } catch (e) { box.textContent = ''; throw e; } finally { b.disabled = false; } });
  return h('div', {}, b, box);
}

// ---- créer un épisode à partir d'un texte collé
let stop;
// La fenêtre s'ouvre toujours vide.
function nouveau() { if (!stop) { $('iaform').reset(); $('iaerr').textContent = $('iaetat').textContent = ''; } $('iadlg').showModal(); }
$('ia').onclick = $('ia2').onclick = nouveau;
$('iaannuler').onclick = () => { if (stop) stop.abort(); else $('iadlg').close(); };
$('iadlg').oncancel = (e) => { if (stop) { e.preventDefault(); stop.abort(); } };
$('iaform').onsubmit = async (ev) => {
  ev.preventDefault(); if (stop) return; const texte = $('iatexte').value.trim(); if (!texte) return $('iatexte').focus(); const moi = stop = new AbortController(); $('iago').disabled = true; $('iaerr').textContent = ''; const t0 = Date.now(); let note = 'Claude réfléchit'; const fini = () => { clearInterval(tick); $('iaetat').textContent = ''; stop = null; $('iago').disabled = false; }, tick = setInterval(() => { $('iaetat').textContent = `${note}… ${Math.round((Date.now() - t0) / 1000)} s`; }, 500);
  try {
    const e = await ecrire({ genre: $('iagenre').value, langue: $('ialangue').value, narrateur: $('iavoix').value, pour: $('iapublic').value, ton: $('iaton').value, style: $('iastyle').value, texte, image: $('iaimage').value.trim(), minutes: +$('iaduree').value, signal: stop.signal, suivi: (m) => { note = m; } }), id = `ep-${Date.now().toString(36)}`; e.id = id;
    if (dirty) await flush(); await dbCall((db) => db.doc(`tele/${id}`).set(e)); await episodes(); fini(); $('iadlg').close(); await open(id); if (ep.id === id && e.repliques.some((r) => cited(r))) show('Cet épisode contient une citation. Avant de fabriquer la vidéo, ouvrez chaque réplique citée, vérifiez le texte et la source, puis cochez la case.'); else if (ep.id === id && e.repliques.some((r) => r.chiffresAVoir)) show(`Nombres à vérifier : réplique ${e.repliques.map((r, i) => (r.chiffresAVoir ? i + 1 : 0)).filter(Boolean).join(', ')}. Ils ne viennent pas de votre texte.`);
  } catch (x) { if (x.code !== 'cancelled') { if ($('iadlg').open && stop === moi) $('iaerr').textContent = x.message; else show(x.message); } } finally { if (stop === moi) fini(); }
};
iaPrete().then((ok) => { $('iago').hidden = !ok; $('iaabsente').hidden = ok; });
function add(i) { ep.repliques.splice(i, 0, { id: newId(), voix: '' }); sel = i; changed(true); $('panel').querySelector('textarea')?.focus(); }
$('add').onclick = () => add(ep.repliques.length); $('reglages').onclick = () => { sel = -1; list(); panel(); if (matchMedia('(max-width:1000px)').matches) $('panel').scrollIntoView(); };

// ---- vidéo
$('export').onclick = guard(async () => {
  if (making) return; show(); const bad = validate(ep); if (bad.length) throw new Error(bad.join('\n'));
  making = true; $('export').disabled = true; $('download').hidden = true; const j = { step: 'voix', done: 0, total: 1 }, t = setInterval(() => { $('progress').hidden = false; $('bar').value = j.done / j.total; $('pct').textContent = `${j.step === 'images' ? `Images : ${Math.floor(100 * j.done / j.total)} %` : j.step === 'montage' ? 'Montage' : 'Préparation'}. Gardez cette page ouverte.`; }, 300);
  try {
    await flush(); await refresh(); if (prev.warning) throw new Error(prev.warning); const p = prev, id = ep.id, f = $('format').value, st = styleDe(ep), [w, h] = FORMATS[f], d = createTele(canvas, f, structuredClone(ep));
    const blob = await encode({ w: w * 1.5, h: h * 1.5, fps: FPS, total: Math.floor(p.total * FPS), sound: p.x, bitrate: 6e6, j, paint: (c, i) => d(c, p.tl, p.total, i / FPS) });
    if (ep.id === id && prev === p && styleDe(ep) === st) { film = { name: `tele_${id}_${f}.mp4`, blob }; $('download').hidden = false; }
    status('Vidéo prête');
  } finally { clearInterval(t); making = false; $('export').disabled = false; $('progress').hidden = true; }
});
$('download').onclick = guard(() => save(film.name, film.blob));

async function open(id) { if (dirty) await flush(); pause(); show(); const e = await read(id); seq++; ep = { ...e, id }; frame(); film = null; $('download').hidden = true; sel = 0; pos = 0; $('episodes').value = id; list(); panel(); await refresh(); pos = Math.min(3, prev.total / 2); paint(); }
async function episodes() { const q = await dbCall((db) => db.collection('tele').get()), l = q.docs.map((d) => ({ id: d.id, t: d.data().titre })); if (!l.some((e) => e.id === DEMO)) l.unshift({ id: DEMO, t: 'الغرس صدقة' }); $('episodes').replaceChildren(h('option', { value: '' }, '+ Nouvel épisode'), ...l.map((e) => h('option', { value: e.id }, e.t || 'Sans titre'))); return l; }
$('episodes').onchange = guard(async () => { if (!$('episodes').value) { $('episodes').value = ep.id; return nouveau(); } try { await open($('episodes').value); } catch (e) { $('episodes').value = ep.id; throw e; } });
$('vide').onclick = async () => {
  if (stop) return; const id = `ep-${Date.now().toString(36)}`, l = $('ialangue').value;
  try { if (dirty) await flush(); await dbCall((db) => db.doc(`tele/${id}`).set({ id, langue: l, narrateur: $('iavoix').value, timbre: MEILLEURE[$('iavoix').value], style: $('iastyle').value === 'auto' ? 'tele' : $('iastyle').value, titre: l === 'fr' ? 'Nouvel épisode' : 'حلقة جديدة', description: '', hashtags: [], repliques: [{ id: 'r1', voix: '', decor: 'rue', lumiere: 'jour', cadre: 'large', acteurs: [], objets: [] }] })); await episodes(); $('iadlg').close(); await open(id); $('panel').querySelector('textarea')?.focus(); } catch (x) { $('iaerr').textContent = x.message; }
};
guard(async () => { await Promise.all(['سلام', 'Aé'].map((x) => document.fonts.load('800 40px "Cairo Tele"', x))); const l = await episodes(); await open(l[0].id); })();
