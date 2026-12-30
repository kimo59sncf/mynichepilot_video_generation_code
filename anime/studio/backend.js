// Liaison du studio avec le serveur local. La version en ligne a la sienne : enligne/backend.js.
export const online = false;
export const api = async (u, o) => { let r; try { r = await fetch(u, o); } catch { throw new Error('Le studio ne répond plus. Vérifiez que la commande « npm run studio » tourne encore.'); } const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? `Erreur ${r.status}`); return j; };
export const mixUrl = (id, key) => `/api/episodes/${id}/mix?${key}`;
export const ask = async (m) => confirm(m);
export const saveFilm = async (id, format) => { const a = document.createElement('a'); a.href = `/api/episodes/${id}/film.mp4?format=${format}`; a.click(); };
export const onStatus = () => {};
