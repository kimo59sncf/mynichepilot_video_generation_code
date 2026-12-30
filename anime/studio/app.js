import { createPainter, FRAMES, MOVES } from '/engine/frame.js';
import { EMOTIONS, POSES } from '/engine/characters.js';
import { EFFECTS } from '/engine/effects.js';
import { strip } from '/engine/timeline.js';
import { FORMATS } from '/engine/frame.js';
import { api, mixUrl, ask, saveFilm, onStatus, online } from './backend.js';

const $ = (i) => document.getElementById(i), ctx = $('cv').getContext('2d'), audio = $('audio');
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
let draw = createPainter(canvas);
const FR = {
  living: 'Salon', bedroom: 'Chambre', kitchen: 'Cuisine', park: 'Parc', sky: 'Ciel', pattern: 'Motif géométrique', day: 'Jour', morning: 'Matin', evening: 'Soir', night: 'Nuit',
  birds: 'Oiseaux', rain: 'Pluie', room: 'Calme', clock: 'Horloge', wide: 'Large', medium: 'Moyen', close: 'Gros plan', extreme: 'Très gros plan', two: 'À plusieurs', prop: 'Objet', push: 'Avancer', pull: 'Reculer', shake: 'Secousse',
  neutral: 'Neutre', happy: 'Joie', laugh: 'Rire', gentle: 'Douceur', sad: 'Tristesse', guilty: 'Culpabilité', cry: 'Pleurs', fear: 'Peur', shock: 'Choc', angry: 'Colère', determined: 'Détermination', think: 'Réflexion',
  idle: 'Au repos', hips: 'Mains aux hanches', chest: 'Main sur le cœur', point: 'Montre du doigt', pointBack: 'Désigne derrière', open: 'Bras ouverts', ball: 'Tient le ballon', throw: 'Lance',
  focus: 'Lignes de tension', impact: 'Impact', speed: 'Vitesse', flash: 'Éclair', dark: 'Assombri', sparkle: 'Étincelles', title: 'Titre', quote: 'Citation', parents: 'Conseil aux parents', end: 'Fin',
};
onStatus((t) => { $('state').textContent = t; });
let meta, ep, prev, sel = null, pos = 0, playing = false, saveTimer, seq = 0, shownKey, rec, dirty = false, saving = Promise.resolve();

const show = (m) => { $('error').hidden = !m; $('error').textContent = m ?? ''; };
const guard = (f) => async (...a) => { try { await f(...a); } catch (e) { show(e.message); $('state').textContent = ''; } };
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? (e[k] = v) : e.setAttribute(k, v); e.append(...kids.filter((x) => x != null)); return e; };
const select = (opts, val, on, none) => { const s = h('select', {}, ...(none ? [h('option', { value: '' }, none)] : []), ...opts.map((o) => h('option', { value: o }, FR[o] ?? meta.cast[o]?.name ?? o))); s.value = val ?? ''; s.onchange = () => on(s.value || undefined); return s; };
const field = (t, el) => h('label', {}, t, el);
const uid = (p) => { const ids = new Set(ep.scenes.flatMap((s) => [s.id, ...s.shots.map((x) => x.id)])); let n = 1; while (ids.has(`${p}-${n}`)) n++; return `${p}-${n}`; };
const find = (id) => { for (const sc of ep.scenes) { if (sc.id === id) return { sc }; const s = sc.shots.find((x) => x.id === id); if (s) return { sc, s }; } return {}; };
const put = (o, k, v) => { if (v === undefined || v === '' || v === false) delete o[k]; else o[k] = v; changed(); };

function changed(rebuild) {
  dirty = true; $('state').textContent = 'Modification en cours…'; renderList(); if (rebuild) renderPanel();
  clearTimeout(saveTimer); saveTimer = setTimeout(guard(flush), 600);
}
async function flush() {
  clearTimeout(saveTimer);
  if (dirty) { const id = ep.id, data = JSON.stringify(ep); dirty = false; const p = saving.catch(() => {}).then(() => api(`/api/episodes/${id}`, { method: 'PUT', body: data })); saving = p; try { await p; } catch (e) { dirty = true; throw e; } }
  await refresh();
}
async function refresh() {
  const n = ++seq, id = ep.id; $('state').textContent = 'Préparation des voix…';
  const p = await api(`/api/episodes/${id}/preview`); if (n !== seq || id !== ep.id) return;
  prev = p; show(p.warning); $('state').textContent = dirty ? 'Modification en cours…' : 'Enregistré';
  if (shownKey !== id + p.key) { shownKey = id + p.key; pause(); audio.src = mixUrl(id, p.key); }
  $('seek').max = p.c.total; pos = Math.min(pos, p.c.total - 0.05); paint(); if (!$('panel').contains(document.activeElement)) renderPanel();
}
const clock = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
function paint() { if (!prev) return; const sc = prev.c.scenes.findLast((s) => pos >= s.start - 1e-6) ?? prev.c.scenes[0]; draw(ctx, prev.c, prev.cast, sc, Math.min(pos - sc.start, sc.dur), prev.envs); $('seek').value = pos; $('time').textContent = `${clock(pos)} / ${clock(prev.c.total)}`; }
function loop() { if (!playing) return; pos = Math.min(audio.currentTime, prev.c.total - 0.05); paint(); requestAnimationFrame(loop); }
function pause() { playing = false; audio.pause(); $('play').textContent = 'Lire'; }
$('play').onclick = guard(async () => { if (playing) return pause(); if (!prev) return; if (pos > prev.c.total - 0.2) pos = 0; audio.currentTime = pos; await audio.play(); playing = true; $('play').textContent = 'Pause'; loop(); });
audio.onended = pause;
$('seek').oninput = () => { pos = +$('seek').value; if (playing) audio.currentTime = pos; paint(); };

function choose(id) {
  sel = id; const { sc, s } = find(id), psc = prev?.c.scenes.find((x) => x.id === sc?.id), ps = psc?.shots.find((x) => x.id === s?.id);
  if (psc) { pause(); pos = psc.start + (ps ? ps.start + Math.min(ps.dur * 0.5, 2.2) : 0.6); paint(); } renderList(); renderPanel(); if (matchMedia('(max-width:1000px)').matches) $('panel').scrollIntoView({ block: 'start' });
}
function renderList() {
  $('list').replaceChildren(...ep.scenes.map((sc, i) => { const t = h('button', { onclick: () => choose(sc.id) }, `Scène ${i + 1} : ${FR[sc.bg]}`); t.setAttribute('aria-current', sel === sc.id);
    return h('div', { className: 'scene' }, t, ...sc.shots.map((s) => { const b = h('button', { className: 'shot', dir: 'rtl', onclick: () => choose(s.id) }, h('b', {}, s.card ? FR[s.card] : s.who ? meta.cast[s.who]?.name : 'Plan muet'), strip(s.text ?? '') || (s.card ? '' : h('span', { dir: 'ltr' }, `${s.dur} s`))); b.setAttribute('aria-current', sel === s.id); return b; })); }));
}
function mover(arr, item) { const i = arr.indexOf(item), go = (d) => () => { arr.splice(i, 1); arr.splice(i + d, 0, item); changed(true); }; return [h('button', { onclick: go(-1), disabled: i === 0 }, 'Monter'), h('button', { onclick: go(1), disabled: i === arr.length - 1 }, 'Descendre')]; }
const newShot = (sc) => { const who = Object.keys(sc.cast ?? {})[0]; return who ? { id: uid('plan'), who, text: 'نَعَمْ.', frame: 'medium', on: who, emo: { [who]: 'neutral' } } : { id: uid('plan'), dur: 3, frame: 'wide' }; };

function renderPanel() {
  const { sc, s } = find(sel), P = $('panel');
  if (!sc) return P.replaceChildren(h('h2', {}, 'Réglages'), h('p', { className: 'hint' }, 'Choisissez une scène ou un plan dans la liste pour le modifier.'));
  if (!s) return scenePanel(P, sc);
  const out = [h('h2', {}, s.card ? `Carton : ${FR[s.card]}` : 'Plan')], text = (k, label) => { const e = h('textarea', { rows: 3, dir: 'rtl', lang: 'ar', value: s[k] ?? '' }); e.oninput = () => { s[k] = e.value; changed(); }; return field(label, e); };
  const dur = () => { const e = h('input', { type: 'number', min: 0.5, max: 120, step: 0.1, value: s.dur ?? 3 }); e.oninput = () => { if (e.value) put(s, 'dur', +e.value); }; return field('Durée (secondes)', e); };
  const people = Object.keys(meta.cast);
  if (s.card === 'quote') out.push(text('text', 'Texte exact'), text('intro', 'Introduction'), text('source', 'Source exacte'), (() => { const c = h('input', { type: 'checkbox', checked: s.verifie === true }); c.onchange = () => put(s, 'verifie', c.checked); return h('label', { className: 'ck' }, c, 'Texte et source vérifiés'); })(), h('p', { className: 'hint' }, 'Une citation est affichée, jamais lue par la voix de synthèse. Faites relire texte et source avant de publier.'), dur());
  else {
    if (s.card === 'parents') out.push(text('title', 'Conseil affiché'));
    if (s.card === 'end') out.push(text('text', 'Question à la famille'));
    if (!s.card) out.push(field('Qui parle', select(people, s.who, (v) => { if (v) { s.who = v; s.text ||= 'نَعَمْ.'; delete s.dur; s.on = v; } else { delete s.who; delete s.thought; s.dur = 3; } changed(true); }, 'Personne (plan muet)')));
    if (s.who) {
      out.push(text('text', 'Réplique'), h('p', { className: 'hint' }, 'Ajoutez les voyelles (تشكيل) : la voix prononce mieux. Les sous-titres les retirent.'));
      if (!s.card) { const c = h('input', { type: 'checkbox', checked: !!s.thought }); c.onchange = () => put(s, 'thought', c.checked); out.push(h('label', { className: 'ck' }, c, 'Pensée intérieure')); }
      out.push(voiceBox(s));
    } else out.push(dur());
    if (!s.card) {
      out.push(h('fieldset', {}, h('legend', {}, 'Caméra'), field('Cadrage', select(FRAMES.filter((f) => f !== 'prop' || s.frame === 'prop'), s.frame ?? 'wide', (v) => put(s, 'frame', v))), field('Centrée sur', select(['', ...Object.keys(sc.cast ?? {})].slice(1), [].concat(s.on ?? s.who ?? [])[0], (v) => put(s, 'on', s.frame === 'two' ? Object.keys(sc.cast) : v), 'La scène')), field('Mouvement', select(MOVES, s.move, (v) => put(s, 'move', v), 'Fixe'))));
      out.push(h('fieldset', {}, h('legend', {}, 'Personnages'), ...Object.keys(sc.cast ?? {}).map((k) => h('div', { className: 'who' }, meta.cast[k].name, select(EMOTIONS, s.emo?.[k] ?? 'neutral', (v) => { s.emo = { ...s.emo, [k]: v }; changed(); }), select(POSES, s.pose?.[k] ?? 'idle', (v) => { s.pose = { ...s.pose, [k]: v }; changed(); })))));
      out.push(h('fieldset', {}, h('legend', {}, 'Effets'), ...EFFECTS.map((f) => { const c = h('input', { type: 'checkbox', checked: !!s.fx?.includes(f) }); c.onchange = () => { s.fx = c.checked ? [...(s.fx ?? []), f] : s.fx.filter((x) => x !== f); changed(); }; return h('label', { className: 'ck' }, c, FR[f]); })));
    }
  }
  const i = sc.shots.indexOf(s);
  out.push(h('div', { className: 'row' }, ...mover(sc.shots, s), h('button', { onclick: () => { const n = newShot(sc); sc.shots.splice(i + 1, 0, n); sel = n.id; changed(true); } }, 'Ajouter un plan après'), h('button', { className: 'quiet', disabled: sc.shots.length < 2, onclick: async () => { if (await ask('Supprimer ce plan ?')) { sc.shots.splice(i, 1); sel = sc.id; changed(true); } } }, 'Supprimer le plan')));
  P.replaceChildren(...out);
}
function voiceBox(s) {
  const mine = prev?.recorded.includes(s.id), url = `/api/episodes/${ep.id}/voices/${s.id}`;
  const send = guard(async (blob) => { $('state').textContent = 'Nettoyage de l’enregistrement…'; await flush(); await api(url, { method: 'POST', body: blob }); await refresh(); renderPanel(); });
  const r = h('button', {}, rec?.id === s.id ? 'Arrêter' : 'Enregistrer ma voix');
  r.onclick = guard(async () => { if (rec) return rec.m.stop(); pause(); let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { throw new Error('Micro inaccessible. Autorisez-le dans le navigateur, ou importez un fichier audio.'); } const m = new MediaRecorder(st), a = []; rec = { m, id: s.id }; m.ondataavailable = (e) => a.push(e.data); m.onstop = () => { st.getTracks().forEach((t) => t.stop()); rec = null; send(new Blob(a)); }; m.start(); r.textContent = 'Arrêter'; });
  const f = h('input', { type: 'file', accept: 'audio/*' }); f.onchange = () => f.files[0] && send(f.files[0]);
  return h('fieldset', {}, h('legend', {}, 'Voix'), h('p', { className: 'hint' }, mine ? 'Votre enregistrement est utilisé.' : 'Voix de synthèse. Une vraie voix sera plus touchante.'), h('div', { className: 'row' }, r, mine ? h('button', { className: 'quiet', onclick: guard(async () => { if (!await ask('Supprimer votre enregistrement et reprendre la voix de synthèse ?')) return; await api(url, { method: 'DELETE' }); await refresh(); renderPanel(); }) }, 'Supprimer l’enregistrement') : null), field('Ou importer un fichier audio', f));
}
function scenePanel(P, sc) {
  const cast = (sc.cast ??= {}), looks = Object.keys(meta.cast).filter((k) => meta.cast[k].look);
  P.replaceChildren(h('h2', {}, 'Scène'), field('Décor', select(meta.backgrounds, sc.bg, (v) => put(sc, 'bg', v))), field('Moment', select(['morning', 'day', 'evening', 'night'], sc.time ?? 'day', (v) => put(sc, 'time', v))), field('Ambiance sonore', select(meta.ambiences, sc.ambience, (v) => put(sc, 'ambience', v), 'Aucune')),
    h('fieldset', {}, h('legend', {}, 'Personnages présents'), ...looks.map((k) => { const c = h('input', { type: 'checkbox', checked: !!cast[k] }); c.onchange = () => { if (c.checked) cast[k] = { x: 400 + (Object.keys(cast).length * 270) % 1200, y: 940, look: 0.4 }; else delete cast[k]; changed(true); }; const x = h('input', { type: 'range', min: 100, max: 1820, value: cast[k]?.x ?? 960, disabled: !cast[k] }); x.setAttribute('aria-label', `Position de ${meta.cast[k].name}`); x.oninput = () => { cast[k].x = +x.value; changed(); }; const t = h('button', { disabled: !cast[k], onclick: () => { cast[k].look = -(cast[k].look || 0.6); changed(); } }, 'Tourner'); return h('div', { className: 'who' }, h('label', { className: 'ck' }, c, meta.cast[k].name), x, t); })),
    h('div', { className: 'row' }, ...mover(ep.scenes, sc), h('button', { onclick: () => { const n = newShot(sc); sc.shots.push(n); sel = n.id; changed(true); } }, 'Ajouter un plan'), h('button', { onclick: () => { const n = { id: uid('plan'), card: 'quote', intro: 'قال رسول الله ﷺ', text: '…', source: '…', dur: 7 }; sc.shots.push(n); sel = n.id; changed(true); } }, 'Ajouter une citation'), h('button', { className: 'quiet', disabled: ep.scenes.length < 2, onclick: async () => { if (await ask('Supprimer cette scène et tous ses plans ?')) { ep.scenes.splice(ep.scenes.indexOf(sc), 1); sel = null; changed(true); } } }, 'Supprimer la scène')));
}
$('add-scene').onclick = () => { const id = uid('scene'), sc = { id, bg: 'living', time: 'day', ambience: 'room', cast: { adam: { x: 760, y: 935, look: 0.6 }, father: { x: 1130, y: 935, look: -0.6 } }, shots: [] }; ep.scenes.push(sc); sc.shots.push(newShot(sc)); sel = id; changed(true); };

let poll, made = '16x9';
function frame() { const [w, h] = FORMATS[$('format').value]; draw = createPainter(canvas, $('format').value); Object.assign($('cv'), { width: w, height: h }); $('cv').classList.toggle('tall', h > w); paint(); }
$('format').onchange = frame;
$('download').onclick = guard(() => saveFilm(ep.id, made));
async function watch() {
  clearTimeout(poll); const id = ep.id, j = await api(`/api/episodes/${id}/render`); if (id !== ep.id) return;
  $('export').disabled = !!j.running; $('progress').hidden = !j.running; $('download').hidden = !!j.running || !['fini', 'ancien'].includes(j.step); made = j.format ?? made;
  if (!j.running && !dirty && prev) $('state').textContent = 'Enregistré';
  if (j.error) show(`L’export a échoué : ${j.error}`);
  if (j.running) { $('bar').value = j.done / j.total; $('pct').textContent = j.step === 'images' ? `Images : ${Math.floor(100 * j.done / j.total)} %` : j.step === 'montage' ? 'Montage du son' : 'Préparation des voix'; if (online) $('pct').textContent += '. Gardez cette page ouverte.'; poll = setTimeout(guard(watch), 700); }
}
$('export').onclick = guard(async () => { show(); await flush(); await api(`/api/episodes/${ep.id}/render`, { method: 'POST', body: JSON.stringify({ format: $('format').value, size: +$('size').value }) }); made = $('format').value; await watch(); });

async function open(id) { if (dirty) await flush(); clearTimeout(poll); ep = await api(`/api/episodes/${id}`); prev = null; sel = null; pos = 0; $('episodes').value = id; history.replaceState(null, '', `#${id}`); renderList(); renderPanel(); watch().catch((e) => show(e.message)); await refresh(); pos = Math.min(3, prev.c.total / 2); paint(); }
async function episodes() { const l = await api('/api/episodes'); $('episodes').replaceChildren(...l.map((e) => h('option', { value: e.id }, e.title))); return l; }
$('episodes').onchange = guard(async () => { try { await open($('episodes').value); } catch (e) { $('episodes').value = ep.id; throw e; } });
$('new').onclick = () => { $('title').value = ''; $('dlg').returnValue = ''; $('dlg').showModal(); };
$('dlg').onclose = guard(async () => { if ($('dlg').returnValue !== 'ok') return; const { id } = await api('/api/episodes', { method: 'POST', body: JSON.stringify({ title: $('title').value }) }); await episodes(); await open(id); });
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

guard(async () => {
  $('sizes').hidden = !online;
  await Promise.all([['700', 'Cairo'], ['900', 'Cairo'], ['700', 'Amiri']].map(([w, f]) => document.fonts.load(`${w} 40px ${f}`, 'سلام')));
  meta = await api('/api/meta'); const l = await episodes(); if (!l.length) return renderPanel(); const want = location.hash.slice(1); await open(l.some((e) => e.id === want) ? want : l[0].id);
})();
