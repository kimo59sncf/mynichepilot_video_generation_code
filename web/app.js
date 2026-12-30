/* ============================================================================
   MyNichePilot — Studio VIP · Logique applicative
   ========================================================================== */
'use strict';

const state = {
  config: null,
  health: null,
  videos: [],
  status: null,
  selectedVariation: 'static', // static | llm | saas
  topicSuggestions: [],
  weeklyPosts: [],
  contentLoading: null,
  running: false,
  currentStage: null,
  renderedCount: 0,
  totalToRender: 5,
  es: null,
  timer: null,
  startedAt: null,
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function apiFetch(path, opts) {
  return fetch(path, opts).then((r) => {
    const ctype = r.headers.get('content-type') || '';
    if (ctype.includes('application/json')) return r.json();
    return r.text();
  });
}

function fmtTime(sec) {
  if (sec == null || isNaN(sec)) return '—';
  sec = Math.floor(sec);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s.toString().padStart(2, '0')}s` : `${s}s`;
}

function fmtSize(b) {
  if (b == null || isNaN(b)) return '—';
  const units = ['o', 'Ko', 'Mo', 'Go'];
  let i = 0;
  while (b >= 1024 && i < units.length - 1) { b /= 1024; i++; }
  return (i === 0 ? Math.round(b) : b.toFixed(1)) + ' ' + units[i];
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

let toastTimer = null;
function toast(msg, type = 'info') {
  const el = $('#toast');
  el.textContent = msg;
  el.className = 'toast show ' + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3400);
}

/* ------- légende sociale & copie ------- */
function socialText(v) {
  return ((v && v.caption) || '') + '\n\n' + ((v && v.hashtags_str) || '').trim();
}

async function copyVideoCaption(name) {
  const v = (state.videos || []).find((x) => x.name === name);
  if (!v) return;
  const text = socialText(v);
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    toast('Légende + hashtags copiés 📋', 'success');
  } catch (e) {
    toast('Impossible de copier automatiquement.', 'error');
  }
}
window.copyVideoCaption = copyVideoCaption;

async function playVideoWithSound(name) {
  const video = $$('video[data-video-name]').find((item) => item.dataset.videoName === name);
  if (!video) return;
  $$('video').forEach((item) => { if (item !== video) item.pause(); });
  video.muted = false;
  video.volume = 1;
  try {
    await video.play();
    video.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) {
    toast('Le navigateur a bloqué la lecture. Utilise le bouton lecture de la vidéo.', 'error');
  }
}
window.playVideoWithSound = playVideoWithSound;

/* ------- fond étoilé ------- */
function buildStars() {
  const wrap = $('#stars');
  const count = 90;
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.className = 'star';
    const size = Math.random() * 2.4 + 0.6;
    s.style.width = size + 'px';
    s.style.height = size + 'px';
    s.style.left = Math.random() * 100 + '%';
    s.style.top = Math.random() * 100 + '%';
    s.style.setProperty('--dur', (Math.random() * 6 + 3) + 's');
    s.style.animationDelay = Math.random() * 5 + 's';
    wrap.appendChild(s);
  }
}

/* ------- navigation ------- */
const SECTIONS = ['dashboard', 'studio', 'tele', 'outputs', 'system'];
const SECTION_TITLES = {
  dashboard: 'Tableau de bord',
  studio: 'Studio de production',
  tele: 'Dessin animé',
  outputs: 'Vidéo complète',
  system: 'État du système',
};

function switchSection(name) {
  $$('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.section === name));
  $$('.section').forEach((s) => s.classList.toggle('is-active', s.id === 'section-' + name));
  $('#pageTitle').textContent = SECTION_TITLES[name] || name;
  $('#pageSubtitle').textContent = name === 'studio'
    ? 'Lance et supervise la génération en direct'
    : name === 'tele' ? 'Vieille télé ou Anime familial, 100 % code' : 'Production vidéo publicitaire 9:16';
}

function bindNav() {
  $$('.nav-item').forEach((b) => b.addEventListener('click', () => switchSection(b.dataset.section)));
  $$('[data-goto]').forEach((b) => b.addEventListener('click', () => switchSection(b.dataset.goto)));
  $('#heroLaunch').addEventListener('click', () => { switchSection('studio'); launch(true); });
}

/* ------- rendu : dashboard ------- */
const PIPELINE = [
  { key: 'assets', title: 'Initialisation & assets', desc: 'Polices, boussole, fond cosmique' },
  { key: 'voice', title: 'Voix off neuronale', desc: 'Edge-TTS fr-FR-HenriNeural' },
  { key: 'music', title: 'Musique & SFX', desc: 'Electro 120 BPM + 4 bruitages' },
  { key: 'mix', title: 'Mixage & ducking', desc: 'Sidechain -8 dB sous la voix' },
  { key: 'render', title: 'Rendu & encodage', desc: 'Pillow + FFmpeg H.264 1080×1920' },
  { key: 'master', title: 'Master final', desc: 'Concaténation des 5 séquences' },
];

function renderPipeline(activeKey) {
  const list = $('#pipelineList');
  if (!list) return;
  const activeIdx = Math.max(0, PIPELINE.findIndex((p) => p.key === activeKey));
  list.innerHTML = PIPELINE.map((p, i) => {
    let cls = '';
    if (state.status && (state.status.status === 'finished' || state.status.status === 'stopped') && i < activeIdx) cls = 'done';
    if (i < activeIdx && state.running) cls = 'done';
    if (i === activeIdx && (state.running || (state.status && state.status.status !== 'idle'))) cls = 'active';
    return `<li class="${cls}">
      <span class="step-num">${i + 1}</span>
      <span class="step-body">
        <span class="step-title">${p.title}</span>
        <span class="step-desc">${p.desc}</span>
      </span>
      <span class="step-dot"></span>
    </li>`;
  }).join('');
}

function renderStats() {
  const c = state.config;
  const totalFrames = c ? Math.round(c.total_duration * c.fps) : 0;
  const produced = state.videos.length;
  const master = state.videos.find((v) => v.is_master);
  const stats = [
    { label: 'Séquences', value: c ? c.sequences.length : '—', unit: 'clips', trend: '5 narrations continues' },
    { label: 'Durée totale', value: c ? c.total_duration.toFixed(1) : '—', unit: 'sec', trend: '9:16 vertical' },
    { label: 'Images générées', value: totalFrames.toLocaleString('fr-FR') || '—', unit: 'frames', trend: `${c ? c.fps : 30} FPS` },
    { label: 'Vidéos produites', value: produced, unit: master ? 'master ✓' : 'fichiers', trend: master ? 'Master disponible' : 'Aucun master pour l’instant' },
  ];
  $('#statsGrid').innerHTML = stats.map((s) => `
    <div class="stat">
      <div class="stat-label">${s.label}</div>
      <div class="stat-value">${s.value} <span class="unit">${s.unit}</span></div>
      <div class="stat-trend">${s.trend}</div>
    </div>`).join('');
}

const PALETTE_KEYS = [
  ['fond_nuit', 'Fond nuit', '#000b15'],
  ['fond_mid', 'Bleu nuit', '#091039'],
  ['gold', 'Or chaud', '#fcd34d'],
  ['amber', 'Ambre', '#eca760'],
  ['orange', 'Orange', '#f59e0b'],
  ['emerald', 'Émeraude', '#34d399'],
  ['cyan', 'Cyan data', '#60a5fa'],
  ['red', 'Alerte', '#ef4444'],
];

function renderPalette() {
  $('#palette').innerHTML = PALETTE_KEYS.map(([key, name, hex]) => `
    <div class="swatch">
      <span class="chip" style="background:${hex}"></span>
      <span class="sw-name">${name}</span>
      <span class="sw-hex">${hex}</span>
    </div>`).join('');
}

/* ------- rendu : vidéo finale ------- */
function renderVideos() {
  const grid = $('#videosGrid');
  if (!grid) return;
  const finalVideos = state.videos.filter((video) => video.is_master);
  if (!finalVideos.length) {
    grid.innerHTML = `<div class="empty-state"><div class="big">🎬</div><p>Aucune vidéo complète pour le moment.<br/>Lance une production complète depuis le Studio.</p></div>`;
    return;
  }
  const orderedVideos = [...finalVideos].sort((a, b) => b.mtime - a.mtime);
  grid.innerHTML = orderedVideos.map((v) => {
    const url = '/api/video/' + encodeURIComponent(v.name) + '?v=' + Math.floor(v.mtime);
    const downloadUrl = '/api/download/' + encodeURIComponent(v.name) + '?v=' + Math.floor(v.mtime);
    const masterBadge = v.is_master ? '🏆 VIDÉO FINALE — 5 séquences assemblées' : (v.sequence_id ? 'Séquence ' + v.sequence_id : 'Clip');
    const displayName = v.is_master ? 'VIDÉO FINALE — Master complet 9:16' : v.name;
    return `
      <article class="${v.is_master ? 'video-card master-card' : 'video-card'}">
        <div class="v-head">
          <span class="v-thumb">${v.is_master ? '🏆' : '🎞️'}</span>
          <div class="v-info">
            <div class="v-name" title="${escapeHtml(v.name)}">${escapeHtml(displayName)}</div>
            <div class="v-meta">${fmtSize(v.size)} · ${new Date(v.mtime * 1000).toLocaleString('fr-FR')} · ${masterBadge}</div>
          </div>
        </div>
        <video controls preload="metadata" playsinline data-video-name="${escapeHtml(v.name)}" src="${url}"></video>
        ${v.caption ? `
        <div class="v-caption">
          <div class="v-caption-head">
            <span class="v-caption-label">📝 Légende sociale</span>
            <button class="btn btn-mini" onclick="copyVideoCaption('${escapeHtml(v.name)}')">Copier</button>
          </div>
          <p class="v-caption-text">${escapeHtml(v.caption)}</p>
          ${(v.hashtags || []).length ? `<div class="v-hashtags">${v.hashtags.map((h) => `<span class="sfx-tag">${escapeHtml(h)}</span>`).join('')}</div>` : ''}
        </div>` : ''}
        <div class="v-actions">
          <button class="btn btn-gold" onclick="playVideoWithSound('${escapeHtml(v.name)}')">Lire avec le son</button>
          <a class="btn btn-outline" href="${downloadUrl}" download="${escapeHtml(v.name)}">Télécharger la vidéo complète</a>
          <a class="btn btn-outline" href="${url}" target="_blank" rel="noopener">Ouvrir</a>
        </div>
      </article>`;
  }).join('');
}

/* ------- thème « Vieille télé » ------- */
const TELE_STATUTS = { a_valider: 'À valider', valide: 'Validée', refuse: 'Refusée' };

async function loadEpisodes() {
  try { state.catalogue = await apiFetch('/api/episodes'); } catch (e) { state.catalogue = {}; }
  fillEpisodes();
}

function fillEpisodes() {
  const anime = $('#teleTheme').value === 'anime';
  state.episodes = (anime ? state.catalogue.anime : state.catalogue.episodes) || [];
  $('#teleVoixField').hidden = !anime;
  const select = $('#teleEpisode');
  const keep = select.value;
  select.innerHTML = state.episodes.map((e) => `<option value="${escapeHtml(e.file)}">${escapeHtml(e.titre)}</option>`).join('');
  if (state.episodes.some((e) => e.file === keep)) select.value = keep;
  showEpisode();
}

function showEpisode() {
  const e = (state.episodes || []).find((x) => x.file === $('#teleEpisode').value);
  $('#teleRun').disabled = !e || Boolean(e.erreur) || state.running;
  const anime = $('#teleTheme').value === 'anime';
  $('#teleInfo').textContent = !e ? (anime && state.catalogue?.anime_probleme) || `Aucun épisode dans le dossier ${anime ? 'anime/episodes/' : 'episodes/'}.`
    : e.erreur || `${e.repliques} répliques. ${e.sources.length ? 'Sources : ' + e.sources.join(', ') : 'Aucune citation religieuse.'}`;
}

async function postTele(path, body) {
  try {
    const res = await fetch('/api/tele/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Action impossible.');
    return true;
  } catch (e) { toast(e.message, 'error'); return false; }
}

function renderTele() {
  const grid = $('#teleGrid');
  const items = state.videos.filter((v) => v.theme);
  $('#teleState').textContent = state.running ? 'Production en cours' : 'Prêt';
  grid.innerHTML = items.length ? items.map((v) => `
    <article class="video-card">
      <div class="v-head"><div class="v-info">
        <div class="v-name" dir="auto">${escapeHtml(v.caption_title || v.name)}</div>
        <div class="v-meta">${v.theme === 'anime' ? 'Anime familial' : 'Vieille télé'} · ${/16x9/.test(v.name) ? 'Paysage' : 'Vertical'} · ${fmtSize(v.size)} · ${TELE_STATUTS[v.statut] || ''}</div>
      </div></div>
      <video controls preload="metadata" playsinline src="/api/video/${encodeURIComponent(v.name)}?v=${Math.floor(v.mtime)}"></video>
      ${v.caption ? `<p class="v-caption-text" dir="rtl" style="white-space:pre-line">${escapeHtml(v.caption)}</p>` : ''}
      <div class="v-actions">
        <button class="btn btn-gold" data-statut="valide" data-video="${escapeHtml(v.name)}">Valider</button>
        <button class="btn btn-outline" data-statut="refuse" data-video="${escapeHtml(v.name)}">Refuser</button>
        <a class="btn btn-outline" href="/api/download/${encodeURIComponent(v.name)}">Télécharger</a>
      </div>
    </article>`).join('') : '<div class="empty-state"><p>Aucun épisode produit pour le moment.</p></div>';
}

function bindTele() {
  $('#teleTheme').addEventListener('change', fillEpisodes);
  $('#teleEpisode').addEventListener('change', showEpisode);
  $('#teleRun').addEventListener('click', async () => {
    if (await postTele('run', { theme: $('#teleTheme').value, voix: $('#teleVoix').value, episode: $('#teleEpisode').value, format: $('#teleFormat').value })) toast('Production lancée. Le détail est dans le Studio.', 'success');
  });
  $('#teleGrid').addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-statut]');
    if (b && await postTele('statut', { video: b.dataset.video, statut: b.dataset.statut })) { toast('Statut enregistré.', 'success'); loadVideos(); }
  });
}

/* ------- rendu : système ------- */
function renderSystem() {
  const grid = $('#systemGrid');
  if (!grid || !state.health) return;
  const h = state.health;
  const cards = [];
  cards.push(sysCard('🐍', 'Python', h.python, (h.python ? 'ok' : 'ko'), h.python_executable || ''));
  cards.push(sysCard('🎞️', 'FFmpeg', (h.ffmpeg && h.ffmpeg.ok) ? (h.ffmpeg.version || 'détecté') : 'Non détecté', (h.ffmpeg && h.ffmpeg.ok) ? 'ok' : 'ko', h.ffmpeg && h.ffmpeg.path ? h.ffmpeg.path : 'Requis pour l’encodage vidéo'));
  cards.push(sysCard('🧩', 'Générateur vidéo', h.generator_importable ? 'Importable' : 'Erreur import', h.generator_importable ? 'ok' : 'ko', h.generator_error || 'generate_video_mynichepilot.py'));
  const deps = Object.entries(h.deps || {});
  ['pillow', 'numpy', 'scipy', 'edge_tts'].forEach((name) => {
    const d = (h.deps || {})[name];
    if (!d) return;
    cards.push(sysCard('📦', name, d.ok ? ('v' + d.version) : d.error || 'manquant', d.ok ? 'ok' : 'ko', ''));
  });
  cards.push(sysCard('📂', 'Dossier de sortie', 'output/', 'ok', h.output_dir || ''));
  grid.innerHTML = cards.join('');
}

function sysCard(icon, name, detail, status, sub) {
  return `
    <div class="sys-card">
      <span class="sys-icon" style="background:rgba(96,165,250,.1)">${icon}</span>
      <div>
        <div class="sys-name">${escapeHtml(name)}</div>
        <div class="sys-detail">${escapeHtml(detail)}${sub ? '<br/>' + escapeHtml(sub) : ''}</div>
        <span class="sys-status ${status}">${status === 'ok' ? '✓ Opérationnel' : '✗ Manquant'}</span>
      </div>
    </div>`;
}

/* ------- console & logs ------- */
const MAX_LOG_LINES = 400;
let logLineCount = 0;

function classifyLine(line) {
  const t = line.trim();
  if (/^[$].*/.test(t) || /python.*generate_video|generate_video.*\.py/.test(t)) return 'cmd';
  if (/^(✔|✓|✅|🎉)/.test(t) || /succès|TERMINÉ|prêt|Prêt|finalisée|mixé|générée|prête/i.test(t)) return 'green';
  if (/^(✖|❌|⚠)/.test(t) || /erreur|échec|Erreur|introuvable|crash/i.test(t)) return 'red';
  if (/^(ℹ|⚙)/.test(t) || /détecté/.test(t)) return 'amber';
  if (/^(>>>|---|===)/.test(t) || /Étape|Concaténation|MASTER|production/i.test(t)) return 'gold';
  if (/^(>>> Rendu)/.test(t) || /Synthèse|Mixage/i.test(t)) return 'cyan';
  return 'dim';
}

function appendLog(raw, color) {
  const consoleEl = $('#console');
  if (!consoleEl) return;
  const line = document.createElement('div');
  line.className = 'console-line ' + (color || classifyLine(raw || ''));
  line.textContent = raw || ' ';
  consoleEl.appendChild(line);
  logLineCount++;
  if (logLineCount > MAX_LOG_LINES) {
    while (consoleEl.children.length > MAX_LOG_LINES) consoleEl.removeChild(consoleEl.firstChild);
  }
  const counter = $('#logCount');
  if (counter) counter.textContent = logLineCount + ' ligne' + (logLineCount > 1 ? 's' : '');
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

function clearConsole() {
  const consoleEl = $('#console');
  if (consoleEl) consoleEl.innerHTML = '';
  logLineCount = 0;
  const counter = $('#logCount');
  if (counter) counter.textContent = '0 ligne';
}

/* ------- progression & stages ------- */
const STAGE_MAP = [
  { key: 'assets', re: /Étape 1|Initialisation des assets/i, pct: 5, label: 'Initialisation des assets' },
  { key: 'voice', re: /Étape 2\.1|Synthèse vocale|Edge-TTS/i, pct: 12, label: 'Voix off neuronale' },
  { key: 'music', re: /Étape 2\.2|musique électro/i, pct: 28, label: 'Musique & SFX procéduraux' },
  { key: 'mix', re: /Étape 2\.3|Mixage/i, pct: 40, label: 'Mixage & ducking' },
  { key: 'render', re: /Rendu vidéo : sequence_|Rendu de \d+ images/i, pct: 45, label: 'Rendu & encodage FFmpeg' },
  { key: 'master', re: /Concaténation/i, pct: 96, label: 'Assemblage du master' },
];

function setProgress(pct, indeterminate) {
  const fill = $('#progressFill');
  if (!fill) return;
  if (indeterminate) {
    fill.className = 'progress-fill indeterminate';
    return;
  }
  fill.className = 'progress-fill';
  fill.style.width = Math.min(100, Math.max(0, pct)) + '%';
}

function setStage(key, label) {
  state.currentStage = key;
  const tag = $('#stageTag');
  if (tag && label) tag.textContent = label;
  renderPipeline(key);
}

function detectStage(raw) {
  for (const st of STAGE_MAP) {
    if (st.re.test(raw)) {
      setStage(st.key, st.label);
      setProgress(st.pct);
      if (st.key === 'render') {
        const m = raw.match(/sequence_(\d)/);
        if (m) {
          const meta = $('#metaSeq');
          if (meta) meta.textContent = 'Séquence ' + m[1];
        }
      }
      return;
    }
  }
  // fin de rendu d'une séquence
  if (/Séquence finalisée/i.test(raw)) {
    state.renderedCount++;
    const pct = 45 + (state.renderedCount / Math.max(1, state.totalToRender)) * 50;
    setProgress(pct);
  }
}

function handleState(payload) {
  const status = payload.s;
  const wasRunning = state.running;
  state.running = status === 'running';
  if (state.status) state.status.status = status;
  if (payload.exit_code != null && state.status) state.status.exit_code = payload.exit_code;

  if (state.running && !wasRunning) startTimer();
  if (!state.running && wasRunning) stopTimer();

  if (status === 'running') {
    state.renderedCount = 0;
    setStage('assets', 'Initialisation…');
    setProgress(2, true);
    appendLog('', 'dim');
  } else if (status === 'finished') {
    if (payload.exit_code === 0) {
      setStage('master', 'Terminé ✓');
      setProgress(100);
      setLiveBadge('done', '✓ Terminé');
      toast('Production terminée avec succès 🎉', 'success');
    } else {
      setLiveBadge('idle', '● Terminé (erreur)');
      toast('Le pipeline s’est terminé avec une erreur.', 'error');
    }
    loadVideos();
  } else if (status === 'stopped') {
    setLiveBadge('idle', '● Interrompu');
    toast('Production interrompue.', 'info');
    loadVideos();
  }
  updateControls();
  refreshMeta();
  renderTele();
  showEpisode();
}

function startTimer() {
  state.startedAt = Date.now();
  stopTimer();
  state.timer = setInterval(refreshMeta, 500);
}

function stopTimer() {
  if (state.timer) { clearInterval(state.timer); state.timer = null; }
}

function refreshMeta() {
  const el = $('#metaElapsed');
  if (!el || !state.running) return;
  if (state.startedAt) el.textContent = fmtTime((Date.now() - state.startedAt) / 1000);
}

function setLiveBadge(cls, label) {
  const badge = $('#liveBadge');
  if (!badge) return;
  badge.className = 'badge badge-live ' + cls;
  badge.textContent = label;
}

function updateControls() {
  const runBtn = $('#runBtn');
  const stopBtn = $('#stopBtn');
  if (runBtn) { runBtn.disabled = state.running; runBtn.textContent = state.running ? 'Production en cours…' : 'Lancer la production'; }
  if (stopBtn) stopBtn.disabled = !state.running;
  if (!state.running) {
    const el = $('#metaState');
    if (el && state.status) el.textContent = state.status.status === 'finished' ? 'Terminé' : (state.status.status === 'stopped' ? 'Interrompu' : 'En attente');
  } else {
    const el = $('#metaState');
    if (el) el.textContent = 'En cours';
  }
}

/* ------- SSE : flux temps réel ------- */
function connectEvents() {
  if (state.es) state.es.close();
  state.es = new EventSource('/api/events');

  state.es.onmessage = (ev) => {
    try {
      const data = JSON.parse(ev.data);
      if (data.e === 'log') {
        appendLog(data.m);
        detectStage(data.m || '');
      } else if (data.e === 'state') {
        handleState(data);
      }
    } catch (e) { /* ignore */ }
  };

  state.es.onerror = () => {
    // reconnexion automatique gérée par le navigateur
  };
}

/* ------- sujets & calendrier éditorial IA ------- */
function contentPayload() {
  return {
    topic: ($('#contentTopic')?.value || '').trim(),
    audience: ($('#contentAudience')?.value || '').trim(),
  };
}

function selectCustomTopic(topic) {
  const input = $('#contentTopic');
  input.value = String(topic || '').trim().slice(0, 500);
  selectVariation('llm');
  const skip = $('#skipAudio');
  if (skip) {
    skip.checked = false;
    $('#skipAudioText').textContent = 'Nouvelle voix off obligatoire avec l’IA';
  }
  switchSection('studio');
  input.focus();
  toast('Sujet sélectionné. Tu peux lancer sa production.', 'success');
}

function renderTopicSuggestions() {
  const target = $('#topicSuggestions');
  if (!state.topicSuggestions.length) { target.innerHTML = ''; return; }
  target.innerHTML = `
    <div class="content-results-head"><h5>Sujets proposés par le LLM</h5><span class="panel-tag">Clique sur Utiliser</span></div>
    <div class="topic-suggestions">${state.topicSuggestions.map((item, index) => `
      <article class="topic-card">
        <h5>${escapeHtml(item.title)}</h5>
        ${item.angle ? `<p>${escapeHtml(item.angle)}</p>` : ''}
        ${item.hook ? `<p class="topic-hook">« ${escapeHtml(item.hook)} »</p>` : ''}
        <button class="btn btn-mini" type="button" data-use-topic="${index}">Utiliser ce sujet</button>
      </article>`).join('')}
    </div>`;
}

function renderWeeklyCalendar() {
  const target = $('#weeklyCalendar');
  if (!state.weeklyPosts.length) { target.innerHTML = ''; return; }
  target.innerHTML = `
    <div class="content-results-head"><h5>Calendrier de publications — 7 jours</h5><span class="panel-tag">Du lundi au dimanche</span></div>
    <div class="calendar-grid">${state.weeklyPosts.map((post, index) => `
      <article class="calendar-post">
        <div class="calendar-day">${escapeHtml(post.day)}<span>${new Date(post.date + 'T12:00:00').toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}</span></div>
        <div>
          <h5>${escapeHtml(post.title || post.topic)}</h5>
          ${post.hook ? `<p>Accroche : ${escapeHtml(post.hook)}</p>` : ''}
          ${post.cta ? `<p>CTA : ${escapeHtml(post.cta)}</p>` : ''}
          <span class="calendar-format">${escapeHtml(post.format || 'Vidéo verticale 9:16')}</span>
        </div>
        <button class="btn btn-mini" type="button" data-calendar-topic="${index}">Produire</button>
      </article>`).join('')}
    </div>`;
}

function updateContentButtons() {
  const loading = state.contentLoading;
  const suggest = $('#suggestTopicsBtn');
  const calendar = $('#calendarBtn');
  if (suggest) {
    suggest.disabled = Boolean(loading);
    suggest.textContent = loading === 'topics' ? 'Recherche en cours…' : 'Proposer 5 sujets';
  }
  if (calendar) {
    calendar.disabled = Boolean(loading);
    calendar.textContent = loading === 'calendar' ? 'Création en cours…' : 'Calendrier hebdomadaire';
  }
}

async function requestContent(kind) {
  if (state.contentLoading) return;
  state.contentLoading = kind;
  updateContentButtons();
  const target = $(kind === 'topics' ? '#topicSuggestions' : '#weeklyCalendar');
  target.innerHTML = '<div class="content-loading">Le LLM prépare le contenu, cela peut prendre quelques secondes…</div>';
  const payload = contentPayload();
  if (kind === 'calendar') {
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    payload.start_date = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
  }
  try {
    const response = await fetch('/api/content/' + kind, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || 'Le LLM n’a pas pu répondre.');
    if (kind === 'topics') {
      state.topicSuggestions = data.topics || [];
      renderTopicSuggestions();
      toast(`${state.topicSuggestions.length} sujets proposés.`, 'success');
    } else {
      state.weeklyPosts = data.posts || [];
      renderWeeklyCalendar();
      toast('Ton calendrier de sept publications est prêt.', 'success');
    }
  } catch (error) {
    target.innerHTML = `<div class="content-error">${escapeHtml(error.message)}</div>`;
    toast(error.message, 'error');
  } finally {
    state.contentLoading = null;
    updateContentButtons();
  }
}

/* ------- actions ------- */
async function launch(auto = false) {
  if (state.running) return;
  const customTopic = ($('#contentTopic')?.value || '').trim();
  if (customTopic && state.selectedVariation === 'static') selectVariation('llm');
  const skip = $('#skipAudio') ? $('#skipAudio').checked : false;
  const outDir = $('#outputDir') ? $('#outputDir').value.trim() : '';
  const body = {
    sequence: null,
    skip_audio: skip,
    output_dir: outDir,
    variation: state.selectedVariation,
    topic: customTopic,
  };
  try {
    const res = await fetch('/api/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (data.ok) {
      setLiveBadge('started', '● Lancement…');
      if (data.task && data.task.variation) selectVariation(data.task.variation);
      if (data.notice) toast(data.notice, 'info');
      else toast(auto ? 'Production lancée depuis le tableau de bord.' : 'Production lancée.', 'success');
    } else {
      toast(data.error || 'Impossible de lancer la production.', 'error');
    }
  } catch (e) {
    toast('Erreur réseau lors du lancement.', 'error');
  }
}

async function stopPipeline() {
  try {
    await fetch('/api/stop', { method: 'POST' });
  } catch (e) {
    toast('Erreur réseau lors de l’arrêt.', 'error');
  }
}

/* ------- chargement des données ------- */
async function loadConfig() {
  try { state.config = await apiFetch('/api/config'); } catch (e) { state.config = null; }
  if (state.config) {
    $('#formatBadge').textContent = `9:16 · ${state.config.width}×${state.config.height}`;
    $('#fpsBadge').textContent = `${state.config.fps} FPS`;
    state.totalToRender = state.config.sequences.length;
    if (state.config.content_provider) selectVariation(state.config.content_provider);
    if (state.config.default_topic) $('#contentTopic').placeholder = `Thématique actuelle : ${state.config.default_topic}`;
  }
}

async function loadHealth() {
  try { state.health = await apiFetch('/api/health'); } catch (e) { state.health = null; }
  renderSystem();
  const saasChip = $('#variationChips [data-var="saas"]');
  const saasAvailable = state.health && state.health.content_saas_available !== false;
  if (saasChip) {
    saasChip.disabled = !saasAvailable;
    saasChip.title = saasAvailable ? '' : 'Service SaaS indisponible — le LLM sera utilisé.';
  }
  if (!saasAvailable && state.selectedVariation === 'saas' && state.health.content_llm_configured) {
    selectVariation('llm');
  }
  const dot = $('#serverDot');
  const label = $('#serverLabel');
  if (dot && label) {
    dot.className = 'server-dot on';
    label.textContent = 'Serveur connecté';
  }
}

async function loadVideos() {
  try {
    const d = await apiFetch('/api/videos');
    state.videos = d.videos || [];
  } catch (e) { state.videos = []; }
  renderVideos();
  renderTele();
  renderStats();
}

async function loadStatus() {
  try {
    const st = await apiFetch('/api/status');
    state.status = st;
    state.running = !!(st.running || st.status === 'running');
    if (state.running) startTimer();
    updateControls();
    refreshMeta();
    if (st.status === 'running') setLiveBadge('running', '● En cours');
    else if (st.status === 'finished') setLiveBadge('done', '✓ Terminé');
    else setLiveBadge('idle', '● En attente');
  } catch (e) { /* ignore */ }
}

/* ------- liaison des événements ------- */
function setVariationHint() {
  const h = $('#variationHint');
  if (!h) return;
  const map = {
    static: 'Template MyNichePilot identique à chaque génération, sans sujet personnalisé.',
    llm: 'Sujet, textes visuels, voix off, sous-titres et hashtags régénérés par le LLM.',
    saas: 'Nécessite Social-Script-Genius actif. Sinon, bascule explicite sur le LLM configuré.',
  };
  h.textContent = map[state.selectedVariation] || map.static;
}

function selectVariation(v) {
  state.selectedVariation = v;
  $$('#variationChips .chip').forEach((x) => x.classList.toggle('active', x.dataset.var === v));
  const skip = $('#skipAudio');
  if (skip) {
    skip.disabled = v !== 'static';
    if (v !== 'static') skip.checked = false;
    $('#skipAudioText').textContent = v === 'static'
      ? 'Non — régénérer la voix off'
      : 'Nouvelle voix off obligatoire avec l’IA';
  }
  setVariationHint();
}

function bindActions() {
  $('#runBtn')?.addEventListener('click', () => launch(false));
  $('#stopBtn')?.addEventListener('click', stopPipeline);
  $('#clearLogBtn')?.addEventListener('click', clearConsole);
  $('#skipAudio')?.addEventListener('change', (e) => {
    const txt = $('#skipAudioText');
    if (txt) txt.textContent = e.target.checked ? 'Oui — réutiliser l’audio existant' : 'Non — régénérer la voix off';
  });
  $$('#variationChips .chip').forEach((chip) => chip.addEventListener('click', () => selectVariation(chip.dataset.var)));
  $('#suggestTopicsBtn')?.addEventListener('click', () => requestContent('topics'));
  $('#calendarBtn')?.addEventListener('click', () => requestContent('calendar'));
  $('#contentTopic')?.addEventListener('input', (event) => {
    if (event.target.value.trim() && state.selectedVariation === 'static') selectVariation('llm');
  });
  $('#topicSuggestions')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-use-topic]');
    if (!button) return;
    const item = state.topicSuggestions[Number(button.dataset.useTopic)];
    if (!item) return;
    selectCustomTopic([item.title, item.angle, item.hook ? `Accroche : ${item.hook}` : ''].filter(Boolean).join(' — '));
  });
  $('#weeklyCalendar')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-calendar-topic]');
    if (!button) return;
    const post = state.weeklyPosts[Number(button.dataset.calendarTopic)];
    if (post) selectCustomTopic(post.topic);
  });
  updateContentButtons();
  setVariationHint();
}

/* ------- démarrage ------- */
async function boot() {
  buildStars();
  bindNav();
  bindActions();
  bindTele();
  renderPipeline(null);
  renderPalette();

  await Promise.all([loadConfig(), loadHealth(), loadVideos(), loadStatus(), loadEpisodes()]);

  renderStats();
  renderPipeline(state.currentStage);

  connectEvents();
}

document.addEventListener('DOMContentLoaded', boot);