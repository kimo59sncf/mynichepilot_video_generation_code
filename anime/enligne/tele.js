// Studio « Vieille télé » en ligne.
import { ACTIONS, FORMATS, FPS, LIGHTS, PLANTS, ZOOMS, createTele, strip, timeline, validate } from './engine/tele.js';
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
const ids = (e) => { const used = new Set(e.repliques.map((r) => r.id).filter(Boolean)); let n = 1; for (const r of e.repliques) if (!r.id) { while (used.has(`r${n}`)) n++; r.id = `r${n}`; used.add(r.id); } return e; };
const read = async (id) => { const s = await dbCall((db) => db.doc(`tele/${id}`).get()); if (s.exists) return ids(structuredClone(s.data())); if (id === DEMO) return ids(await json(`./${DEMO}.json`)); throw new Error('Cet épisode n’existe plus.'); };
const newId = () => { const s = new Set(ep.repliques.map((r) => r.id)); let n = 1; while (s.has(`r${n}`)) n++; return `r${n}`; };
async function flush() { clearTimeout(timer); if (dirty) { const id = ep.id, data = structuredClone(ep); dirty = false; const p = saving.catch(() => {}).then(() => dbCall((db) => db.doc(`tele/${id}`).set(data))); saving = p; try { await p; } catch (e) { dirty = true; throw e; } } }
function changed(again) { dirty = true; status('Modification en cours…'); list(); if (again) panel(); clearTimeout(timer); timer = setTimeout(guard(async () => { await flush(); await refresh(); }), 700); }

// ---- voix : une seule voix de synthèse par épisode, pour ne pas en changer au milieu
const mixer = caller('./son-worker.js'), mem = new Map(), ready = json('./voix/pretes/liste.json').then((l) => new Set(l));
const spoken = (t) => t.replace(/ة[\u064b-\u0652]*(?=\s*([.،,؛:!؟…]|$))/g, 'هْ');
function line(text, kind) {
  const k = kind === 'edge' ? lineKey({ who: 'hamed', text }) : `k-${lineKey({ who: 'kareem', text })}`; if (mem.has(k)) return mem.get(k);
  const p = (async () => { if (kind === 'edge') return decode(await (await fetch(`./voix/pretes/${k}.mp3`)).arrayBuffer()); const c = await cache(k); if (c) return c; const x = await speak({ text: spoken(text), v: { pitch: 1, formant: 1 }, speed: 1 }); cache(k, x); return x; })();
  mem.set(k, p); p.catch(() => mem.delete(k)); return p;
}
async function prepare() {
  const e = structuredClone(ep), rs = await recordings(`tele/${e.id}`), L = e.repliques, R = await ready, rest = L.filter((r) => !rs[r.id] && r.voix?.trim()), kind = rest.every((r) => R.has(lineKey({ who: 'hamed', text: r.voix }))) ? 'edge' : 'kareem'; let done = 0, err;
  const voices = await Promise.all(L.map(async (r) => { if (!rs[r.id] && !r.voix?.trim()) return null; try { return rs[r.id] ? await recorded(`tele/${e.id}`, r.id, rs[r.id]) : await line(r.voix, kind); } catch (x) { err ??= x; return null; } finally { status(`Voix : ${++done} sur ${L.length}`); } }));
  const { tl, total } = timeline(e, voices.map((v) => v ? v.length / SR : undefined)), key = hash(JSON.stringify([tl, kind, L.map((r) => [r.voix, rs[r.id]?.v])]));
  if (prev?.key === key && prev.id === e.id) return prev;
  status('Mélange du son…'); const x = await mixer({ tl, total, voices });
  return { id: e.id, key, tl, total, x, mine: new Set(Object.keys(rs)), warning: err ? `Une partie des voix manque : ${err.message} Vous pouvez enregistrer la vôtre à la place.` : null };
}
async function refresh() {
  const n = ++seq, id = ep.id, p = await prepare(); if (n !== seq || id !== ep.id) return;
  if (p !== prev) { pause(); if (prev?.url) URL.revokeObjectURL(prev.url); prev = p; p.url = URL.createObjectURL(new Blob([wavBytes(p.x)], { type: 'audio/wav' })); audio.src = p.url; if (film) { film = null; $('download').hidden = true; } }
  show(p.warning); status(dirty ? 'Modification en cours…' : 'Enregistré'); $('seek').max = p.total; pos = Math.min(pos, p.total - .05); paint(); list(); if (!$('panel').contains(document.activeElement)) panel();
}

// ---- aperçu
const clock = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
function paint() { if (!prev) return; draw(ctx, prev.tl, prev.total, pos); $('seek').value = pos; $('time').textContent = `${clock(pos)} / ${clock(prev.total)}`; }
function frame() { const f = $('format').value, [w, h] = FORMATS[f]; Object.assign($('cv'), { width: w, height: h }); $('cv').classList.toggle('tall', h > w); draw = createTele(canvas, f); paint(); }
function loop() { if (!playing) return; pos = Math.min(audio.currentTime, prev.total - .05); paint(); requestAnimationFrame(loop); }
function pause() { playing = false; audio.pause(); $('play').textContent = 'Lire'; }
$('play').onclick = guard(async () => { if (playing) return pause(); if (!prev) return; if (pos > prev.total - .2) pos = 0; audio.currentTime = pos; await audio.play(); playing = true; $('play').textContent = 'Pause'; loop(); });
audio.onended = pause; $('seek').oninput = () => { pos = +$('seek').value; if (playing) audio.currentTime = pos; paint(); }; $('format').onchange = frame;

// ---- liste et réglages
function choose(i) { sel = i; const r = prev?.tl[i]; if (r) { pause(); pos = (r.t0 + r.t1) / 2; paint(); } list(); panel(); if (matchMedia('(max-width:1000px)').matches) $('panel').scrollIntoView({ block: 'start' }); }
const cited = (r) => ['hadith', 'ayah'].includes(r.type);
function list() { $('list').replaceChildren(...ep.repliques.map((r, i) => { const b = h('button', { className: `shot${cited(r) ? ' cite' : ''}${cited(r) && !(r.source && r.verifie) ? ' bad' : ''}`, dir: 'rtl', onclick: () => choose(i) }, r.texte || strip(r.voix) || '…', h('i', { dir: 'ltr' }, [cited(r) ? FR[r.type] : null, ...(r.actions ?? []).map((a) => FR[a])].filter(Boolean).join(', ') || 'Récit')); b.setAttribute('aria-current', sel === i); return b; })); }
const area = (o, k, label, rows = 3) => { const e = h('textarea', { rows, dir: 'rtl', lang: 'ar', value: o[k] ?? '' }); e.oninput = () => put(o, k, e.value); return field(label, e); };
function panel() {
  const P = $('panel'), r = ep.repliques[sel];
  if (!r) return P.replaceChildren(h('h2', {}, 'Titre et description'), area(ep, 'titre', 'Titre', 2), area(ep, 'description', 'Description pour la publication'), h('p', { className: 'hint' }, 'Le scénario peut aussi être produit par MyNichePilot : déposez le fichier dans son dossier « episodes ».'), h('button', { onclick: guard(() => save(`${ep.id}.json`, JSON.stringify(ep, null, 2))) }, 'Télécharger le scénario'));
  const L = ep.repliques, move = (d) => () => { L.splice(sel, 1); sel += d; L.splice(sel, 0, r); changed(true); }, acts = r.actions ?? [];
  const setAct = (i) => (v) => { const a = [...acts]; if (v) a[i] = v; else a.splice(i, 1); put(r, 'actions', a.filter(Boolean).length ? a.filter(Boolean) : undefined, true); };
  const voix = area(r, 'voix', 'Texte de la réplique'), ta = voix.querySelector('textarea'); const redo = () => { delete r.verifie; const c = P.querySelector('#verif input'); if (c) c.checked = false; };
  ta.oninput = () => { if (!cited(r)) delete r.texte; redo(); put(r, 'voix', ta.value); if (!r.voix) r.voix = ''; };
  const out = [h('h2', {}, `Réplique ${sel + 1}`), field('Type', select(['recit', 'hadith', 'ayah'], r.type ?? 'recit', (v) => { if (v === 'recit') { delete r.source; delete r.verifie; } put(r, 'type', v === 'recit' ? undefined : v, true); })), voix, h('p', { className: 'hint' }, 'Ajoutez les voyelles (تشكيل) pour une meilleure lecture. Elles sont retirées du texte affiché.')];
  if (cited(r)) { const c = box('Texte et source vérifiés', r.verifie, (v) => put(r, 'verifie', v)); c.id = 'verif'; const both = [area(r, 'texte', 'Texte affiché, avec les guillemets «»', 3), area(r, 'source', 'Source exacte (recueil et numéro)', 2)]; for (const b of both) { const e = b.querySelector('textarea'), f = e.oninput; e.oninput = () => { redo(); f(); }; } out.push(...both, c, h('p', { className: 'hint' }, 'Sans source vérifiée, la vidéo ne peut pas être fabriquée. Cette citation sera lue par la voix choisie ci-dessous.')); }
  const mine = prev?.id === ep.id && prev.mine.has(r.id);
  const send = guard(async (blob) => { status('Nettoyage de l’enregistrement…'); const b = base(); await flush(); await saveRec(b, r.id, blob); await refresh(); panel(); });
  const m = h('button', {}, rec ? 'Arrêter' : 'Enregistrer ma voix'); m.onclick = guard(async () => { if (rec) return rec.stop(); pause(); let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { throw new Error('Micro inaccessible. Autorisez-le, ouvrez la page dans Safari ou Chrome, ou importez un fichier audio.'); } const a = []; rec = new MediaRecorder(st); rec.ondataavailable = (e) => a.push(e.data); rec.onstop = () => { st.getTracks().forEach((t) => t.stop()); rec = null; m.textContent = 'Enregistrer ma voix'; send(new Blob(a)); }; rec.start(); m.textContent = 'Arrêter'; });
  const file = h('input', { type: 'file', accept: 'audio/*' }); file.onchange = () => file.files[0] && send(file.files[0]);
  out.push(h('fieldset', {}, h('legend', {}, 'Voix'), h('p', { className: 'hint' }, mine ? 'Votre enregistrement est utilisé.' : 'Voix de synthèse.'), h('div', { className: 'row' }, m, mine ? h('button', { className: 'quiet', onclick: guard(async () => { if (!await ask('Supprimer votre enregistrement ?')) return; const b = base(), all = await recordings(b), old = all[r.id]; await dbCall((db) => db.doc(`${b}/voix/${r.id}`).delete()); delete all[r.id]; clearRec(b, r.id, old).catch(() => {}); await refresh(); panel(); }) }, 'Supprimer') : null), field('Ou importer un fichier audio', file)));
  const jour = h('input', { type: 'number', min: 0, max: 9999, value: r.jour ?? '' }); jour.oninput = () => put(r, 'jour', jour.value === '' ? undefined : +jour.value); const same = 'Comme avant';
  const et = h('input', { dir: 'rtl', lang: 'ar', value: r.etiquette ?? '', placeholder: 'بعد سنين' }); et.oninput = () => put(r, 'etiquette', et.value);
  out.push(h('fieldset', {}, h('legend', {}, 'Image'), h('div', { className: 'deux' }, field('Geste', select(ACTIONS, acts[0], setAct(0), 'Au repos')), field('Puis', select(ACTIONS, acts[1], setAct(1), 'Rien')), field('Lumière', select([...Object.keys(LIGHTS), 'jours'], r.lumiere, (v) => put(r, 'lumiere', v), same)), field('Plante', select(Object.keys(PLANTS), r.plante, (v) => put(r, 'plante', v), same)), field('Cadrage', select(Object.keys(ZOOMS), r.cadre, (v) => put(r, 'cadre', v), same)), field('Compteur de jours', jour)), field('Étiquette en haut', et), box('Des oiseaux arrivent', r.oiseaux, (v) => put(r, 'oiseaux', v))));
  out.push(h('div', { className: 'row' }, h('button', { disabled: sel === 0, onclick: move(-1) }, 'Monter'), h('button', { disabled: sel === L.length - 1, onclick: move(1) }, 'Descendre'), h('button', { onclick: () => add(sel + 1) }, 'Ajouter après'), h('button', { className: 'quiet', disabled: L.length < 2, onclick: async () => { if (await ask('Supprimer cette réplique ?')) { L.splice(L.indexOf(r), 1); sel = Math.min(sel, L.length - 1); changed(true); } } }, 'Supprimer')));
  P.replaceChildren(...out);
}
function add(i) { ep.repliques.splice(i, 0, { id: newId(), voix: '' }); sel = i; changed(true); $('panel').querySelector('textarea')?.focus(); }
$('add').onclick = () => add(ep.repliques.length); $('reglages').onclick = () => { sel = -1; list(); panel(); if (matchMedia('(max-width:1000px)').matches) $('panel').scrollIntoView(); };

// ---- vidéo
$('export').onclick = guard(async () => {
  if (making) return; show(); const bad = validate(ep); if (bad.length) throw new Error(bad.join('\n'));
  making = true; $('export').disabled = true; $('download').hidden = true; const j = { step: 'voix', done: 0, total: 1 }, t = setInterval(() => { $('progress').hidden = false; $('bar').value = j.done / j.total; $('pct').textContent = `${j.step === 'images' ? `Images : ${Math.floor(100 * j.done / j.total)} %` : j.step === 'montage' ? 'Montage' : 'Préparation'}. Gardez cette page ouverte.`; }, 300);
  try {
    await flush(); await refresh(); if (prev.warning) throw new Error(prev.warning); const p = prev, id = ep.id, f = $('format').value, [w, h] = FORMATS[f], d = createTele(canvas, f);
    const blob = await encode({ w: w * 1.5, h: h * 1.5, fps: FPS, total: Math.floor(p.total * FPS), sound: p.x, bitrate: 6e6, j, paint: (c, i) => d(c, p.tl, p.total, i / FPS) });
    if (ep.id === id && prev === p) { film = { name: `tele_${id}_${f}.mp4`, blob }; $('download').hidden = false; }
    status('Vidéo prête');
  } finally { clearInterval(t); making = false; $('export').disabled = false; $('progress').hidden = true; }
});
$('download').onclick = guard(() => save(film.name, film.blob));

async function open(id) { if (dirty) await flush(); pause(); show(); const e = await read(id); seq++; ep = { ...e, id }; film = null; $('download').hidden = true; sel = 0; pos = 0; $('episodes').value = id; list(); panel(); await refresh(); pos = Math.min(3, prev.total / 2); paint(); }
async function episodes() { const q = await dbCall((db) => db.collection('tele').get()), l = q.docs.map((d) => ({ id: d.id, t: d.data().titre })); if (!l.some((e) => e.id === DEMO)) l.unshift({ id: DEMO, t: 'الغرس صدقة' }); $('episodes').replaceChildren(...l.map((e) => h('option', { value: e.id }, e.t || 'Sans titre'))); return l; }
$('episodes').onchange = guard(async () => { try { await open($('episodes').value); } catch (e) { $('episodes').value = ep.id; throw e; } });
$('new').onclick = () => { $('title').value = ''; $('dlg').returnValue = ''; $('dlg').showModal(); };
$('dlg').onclose = guard(async () => { if ($('dlg').returnValue !== 'ok' || !$('title').value.trim()) return; const id = `ep-${Date.now().toString(36)}`; await dbCall((db) => db.doc(`tele/${id}`).set({ id, titre: $('title').value.trim(), description: '', hashtags: [], repliques: [{ id: 'r1', voix: 'السَّلَامُ عَلَيْكُمْ.', lumiere: 'matin', actions: ['marche'] }] })); await episodes(); await open(id); });
guard(async () => { await document.fonts.load('800 40px "Cairo Tele"', 'سلام'); frame(); const l = await episodes(); await open(l[0].id); })();
