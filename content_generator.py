#!/usr/bin/env python3
"""
=============================================================================
MyNichePilot — Générateur de Contenu Variable (LLM / SaaS / Statique)
=============================================================================
Rend le script publicitaire NON déterministe : à chaque lancement, les
séquences (titre, voix off, hooks) et les hashtags peuvent être régénérés
par une IA au lieu d'utiliser le texte figé de `SEQUENCES_CONFIG`.

Trois fournisseurs ("providers"), choisis via `CONTENT_PROVIDER` (ou `--variation`) :

  • "static"  (défaut) : contenu fixe actuel (aucun appel réseau).
  • "llm"     : API Chat-Completions compatible OpenAI (configurable).
               Env : OPENAI_API_KEY / OPENAI_BASE_URL / OPENAI_MODEL.
  • "saas"    : API « Social-Script-Genius » (POST /api/generate).
               Env : SAAS_API_URL / SAAS_PLATFORM / SAAS_DURATION.

Toute erreur de fournisseur est remontée explicitement : une demande IA ne retombe
jamais silencieusement sur le template statique.
=============================================================================
"""

import json
import os
import urllib.request
import urllib.error
from datetime import date, datetime, timedelta

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CACHE_FILE = os.path.join(BASE_DIR, "output", "_content_cache.json")


class ContentGenerationError(RuntimeError):
    """Erreur explicite de génération IA, sans repli silencieux au contenu fixe."""


def _env(name, default=""):
    return (os.environ.get(name) or default).strip()


def _load_dotenv(path=None):
    """Charge un fichier `.env` simple (KEY=VALUE) — aucune dépendance externe.

    Ne remplace jamais une variable déjà présente dans l'environnement réel.
    """
    path = path or os.path.join(BASE_DIR, ".env")
    if not os.path.isfile(path):
        return
    try:
        with open(path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, _, value = line.partition("=")
                key = key.strip()
                value = value.strip()
                if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
                    value = value[1:-1]
                if key and key not in os.environ:
                    os.environ[key] = value
    except Exception:
        pass


# Charge `.env` avant de construire la configuration (clés LLM/SaaS)
_load_dotenv()


# -----------------------------------------------------------------------------
# Configuration (variables d'environnement)
# -----------------------------------------------------------------------------
CONFIG = {
    "provider": _env("CONTENT_PROVIDER", "static").lower(),
    "topic": _env("CONTENT_TOPIC",
                  "MyNichePilot, le coach IA d'execution business pour solopreneurs et createurs"),
    "openai_api_key": _env("OPENAI_API_KEY") or _env("AI_INTEGRATIONS_OPENAI_API_KEY"),
    "openai_base_url": _env("OPENAI_BASE_URL") or _env("AI_INTEGRATIONS_OPENAI_BASE_URL"),
    "openai_model": _env("OPENAI_MODEL", "gpt-4o-mini"),
    "openai_temperature": _env("OPENAI_TEMPERATURE", ""),
    "saas_api_url": _env("SAAS_API_URL", "http://localhost:5001/api"),
    "saas_platform": _env("SAAS_PLATFORM", "tiktok"),
    "saas_duration": _env("SAAS_DURATION", "1min"),
}

_NARRATIVE = [
    ("Hook choc", "surcharge mentale, trop d'idees, trouver sa niche"),
    ("Probleme & solution", "analyse concurrence lente, risque d'echec, coach IA NichePilot"),
    ("Demonstration SaaS", "diagnostic en direct, score 94/100, roadmap 16 semaines"),
    ("Transformation", "du doute a la certitude, niche validee, offre irresistible"),
    ("Appel a l'action", "diagnostic gratuit sur mynichepilot.com, lancer son business"),
]

_CUSTOM_NARRATIVE = [
    ("Accroche", "probleme concret lie au sujet et promesse claire de la video"),
    ("Probleme & solution", "obstacles reels de l'audience et solution directement actionnable"),
    ("Conseils pratiques", "exemples, etapes ou demonstration concrete lies au sujet"),
    ("Benefices", "transformation et resultats credibles pour l'audience"),
    ("Appel a l'action", "prochaine etape simple et pertinente pour le sujet"),
]

_SYSTEM_PROMPT = (
    "Tu es un copywriter expert en publicites video courtes (format vertical 9:16). "
    "Tu reponds UNIQUEMENT avec un objet JSON valide, sans texte autour, sans ```. "
    "Le JSON doit respecter exactement cette forme : "
    '{"sequences":[{"id":1,"title":"...","visual_headline":"...",'
    '"visual_points":["...","...","..."],"cta":"...",'
    '"voice_text":"...","hashtags":["#..."]}, ...],"campaign_hashtags":["#..."]}. '
    "Le champ voice_text est un script de voix off naturel, fluide, pret a lire, "
    "calibre pour la duree demandee (environ 2,4 mots par seconde en francais). "
    "visual_headline est un titre percutant de 80 caracteres maximum. "
    "visual_points contient trois textes courts et concrets de 70 caracteres maximum. "
    "Le champ cta est rempli uniquement pour la sequence 5. Tout est en francais courant."
)


def _extract_json(text):
    """Tolère le Markdown et le texte parasite autour du JSON."""
    if not text:
        return None
    try:
        return json.loads(text)
    except Exception:
        pass
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end <= start:
        return None
    try:
        return json.loads(text[start:end + 1])
    except Exception:
        return None


def _post_json(url, payload, headers, timeout=60):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, method="POST", headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            return json.loads(body)
    except urllib.error.HTTPError as e:
        detail = ""
        try:
            detail = e.read().decode("utf-8", errors="replace")
        except Exception:
            pass
        raise urllib.error.URLError(f"HTTP {e.code}: {detail[:400]}") from e

def _llm_chat_json(system_prompt, user_prompt):
    """Appelle un LLM compatible OpenAI et exige une réponse JSON exploitable."""
    key = CONFIG["openai_api_key"]
    base = CONFIG["openai_base_url"].rstrip("/")
    model = CONFIG["openai_model"]
    if not key or not base:
        raise ContentGenerationError(
            "LLM non configuré. Renseigne OPENAI_API_KEY et OPENAI_BASE_URL dans le fichier .env."
        )
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    if CONFIG["openai_temperature"]:
        try:
            payload["temperature"] = float(CONFIG["openai_temperature"])
        except ValueError:
            pass
    headers = {"Content-Type": "application/json", "Authorization": "Bearer " + key}
    try:
        data = _post_json(base + "/chat/completions", payload, headers)
        content = (data.get("choices") or [{}])[0].get("message", {}).get("content", "")
    except Exception as exc:
        raise ContentGenerationError(f"Le service LLM est indisponible : {exc}") from exc
    parsed = _extract_json(content)
    if not isinstance(parsed, dict):
        raise ContentGenerationError("Le LLM n'a pas renvoyé un objet JSON valide.")
    return parsed


def _llm_generate(sequences, topic=None):
    """Fournisseur LLM : un seul appel renvoie les 5 séquences variées."""
    subject = (topic or CONFIG["topic"]).strip()
    custom_topic = bool(topic and topic.strip())
    narrative = _CUSTOM_NARRATIVE if custom_topic else _NARRATIVE
    user_parts = [f"Sujet : {subject}", "Genere 5 sequences entierement adaptees a ce sujet :"]
    if custom_topic:
        user_parts.append(
            "Ne mentionne pas MyNichePilot ou NichePilot et n'utilise pas son discours commercial "
            "par defaut, sauf si le sujet le demande. N'invente ni score, ni roadmap, ni produit."
        )
    for s in sequences:
        dur = s.get("duration", 9)
        words = max(12, int(dur * 2.4))
        idx = s["id"] - 1 if 0 <= s["id"] - 1 < len(narrative) else 0
        label, theme = narrative[idx]
        user_parts.append(
            f"Sequence {s['id']} — {label} ({theme}) : duree {dur}s (~{words} mots)."
        )
    user_prompt = "\n".join(user_parts) + "\nRenvoie le JSON attendu."
    return _llm_chat_json(_SYSTEM_PROMPT, user_prompt)


def suggest_topics(topic="", audience="", count=5):
    """Propose des angles de vidéos exploitables immédiatement dans le studio."""
    context = (topic or CONFIG["topic"]).strip()
    target = (audience or "").strip()
    system = (
        "Tu es un strategie de contenus courts pour reseaux sociaux. "
        "Reponds uniquement en JSON avec cette forme : "
        '{"topics":[{"title":"...","angle":"...","hook":"..."}]}. '
        "Les sujets sont specifiques, distincts, utiles et adaptés a des videos de 45 secondes."
    )
    user = f"Thematique : {context}\nAudience : {target or 'non precisee'}\nPropose {count} sujets en francais."
    data = _llm_chat_json(system, user)
    raw_topics = data.get("topics")
    if not isinstance(raw_topics, list) or not raw_topics:
        raise ContentGenerationError("Le LLM n'a renvoyé aucune proposition de sujet.")
    topics = []
    for item in raw_topics[:count]:
        if isinstance(item, str):
            item = {"title": item}
        if not isinstance(item, dict) or not str(item.get("title") or "").strip():
            continue
        topics.append({
            "title": str(item.get("title")).strip()[:180],
            "angle": str(item.get("angle") or "").strip()[:400],
            "hook": str(item.get("hook") or "").strip()[:300],
        })
    if not topics:
        raise ContentGenerationError("Les propositions du LLM sont incompletes.")
    return {"context": context, "topics": topics}


def generate_weekly_calendar(topic="", audience="", start_date=None):
    """Génère sept publications, du lundi au dimanche, avec angle et accroche."""
    context = (topic or CONFIG["topic"]).strip()
    target = (audience or "").strip()
    if start_date:
        try:
            monday = datetime.strptime(start_date, "%Y-%m-%d").date()
        except ValueError as exc:
            raise ContentGenerationError("Date de début invalide ; format attendu : AAAA-MM-JJ.") from exc
    else:
        today = date.today()
        monday = today - timedelta(days=today.weekday())
    days = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]
    system = (
        "Tu es un strategie editorial expert des reseaux sociaux. Reponds uniquement en JSON : "
        '{"posts":[{"day":"Lundi","topic":"...","title":"...","hook":"...",'
        '"format":"...","cta":"...","hashtags":["#..."]}]}. '
        "Fournis exactement sept posts varies et actionnables, un par jour, en francais. "
        "Chaque topic doit pouvoir servir directement de brief pour une video verticale de 45 secondes."
    )
    user = (
        f"Thematique : {context}\nAudience : {target or 'non precisee'}\n"
        f"Semaine commencant le {monday.isoformat()}.\n"
        "Construis le calendrier du lundi au dimanche avec des formats varies."
    )
    data = _llm_chat_json(system, user)
    raw_posts = data.get("posts")
    if not isinstance(raw_posts, list) or len(raw_posts) < 7:
        raise ContentGenerationError("Le LLM doit renvoyer sept publications pour composer la semaine.")
    posts = []
    for index, item in enumerate(raw_posts[:7]):
        if not isinstance(item, dict):
            raise ContentGenerationError("Le calendrier LLM contient une publication invalide.")
        current = monday + timedelta(days=index)
        title = str(item.get("title") or item.get("topic") or "").strip()
        subject = str(item.get("topic") or title).strip()
        if not subject:
            raise ContentGenerationError("Une publication du calendrier n'a pas de sujet.")
        hashtags = item.get("hashtags") if isinstance(item.get("hashtags"), list) else []
        posts.append({
            "day": days[index],
            "date": current.isoformat(),
            "topic": subject[:500],
            "title": (title or subject)[:180],
            "hook": str(item.get("hook") or "").strip()[:300],
            "format": str(item.get("format") or "Video verticale 9:16").strip()[:100],
            "cta": str(item.get("cta") or "").strip()[:200],
            "hashtags": [str(tag).strip()[:60] for tag in hashtags[:8] if str(tag).strip()],
        })
    return {"context": context, "start_date": monday.isoformat(), "posts": posts}


def _split_script(script, n):
    """Découpe un script en n segments équilibrés (par phrases)."""
    if not script:
        return []
    import re
    parts = [p.strip() for p in re.split(r"(?<=[.!?…])\s+", script) if p.strip()]
    if len(parts) <= 1:
        words = script.split()
        k = max(1, len(words) // max(1, n))
        return [" ".join(words[i:i + k]) for i in range(0, len(words), k)]
    if len(parts) <= n:
        return parts
    chunk_size = max(1, round(len(parts) / n))
    return [" ".join(parts[i:i + chunk_size]) for i in range(0, len(parts), chunk_size)]


def _saas_generate(sequences, topic=None):
    """Fournisseur SaaS : POST /api/generate de Social-Script-Genius."""
    url = CONFIG["saas_api_url"].rstrip("/") + "/generate"
    payload = {
        "prompt": (topic or CONFIG["topic"]).strip(),
        "platform": CONFIG["saas_platform"],
        "duration": CONFIG["saas_duration"],
        "language": "fr",
    }
    headers = {"Content-Type": "application/json"}
    data = _post_json(url, payload, headers)
    if not isinstance(data, dict) or "error" in data:
        return None

    script = data.get("script", "")
    hashtags = data.get("hashtags") or []
    hooks = data.get("hooks") or []
    sentences = _split_script(script, len(sequences))
    result = {"campaign_hashtags": hashtags, "sequences": []}
    for i, s in enumerate(sequences):
        voice = sentences[i] if i < len(sentences) else ""
        title = hooks[i % len(hooks)] if hooks else s.get("title", "")
        seq_hashtags = hashtags[:3] if hashtags else []
        result["sequences"].append({
            "id": s["id"],
            "title": title or s.get("title", ""),
            "voice_text": voice or s.get("voice_text", ""),
            "hashtags": seq_hashtags,
        })
    return result


def generate_campaign(sequences, topic=None):
    """Retourne le contenu demandé ou lève une erreur explicite si l'IA échoue."""
    if not sequences:
        return None
    provider = CONFIG["provider"]
    if provider == "llm":
        return _llm_generate(sequences, topic=topic)
    if provider == "saas":
        try:
            return _saas_generate(sequences, topic=topic)
        except Exception as exc:
            raise ContentGenerationError(f"Le fournisseur SaaS est indisponible : {exc}") from exc
    return None


def write_content_cache(campaign):
    """Persiste le contenu généré pour captions.py / l'interface."""
    if not campaign:
        return None
    try:
        os.makedirs(os.path.dirname(CACHE_FILE), exist_ok=True)
        with open(CACHE_FILE, "w", encoding="utf-8", newline="\n") as f:
            json.dump(campaign, f, ensure_ascii=False, indent=2)
        return CACHE_FILE
    except Exception:
        return None


def read_content_cache():
    """Lit le cache de contenu s'il existe, sinon None."""
    if not os.path.isfile(CACHE_FILE):
        return None
    try:
        with open(CACHE_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


if __name__ == "__main__":
    seqs = [
        {"id": 1, "duration": 8.60, "title": "Hook", "voice_text": ""},
        {"id": 2, "duration": 9.20, "title": "Probleme", "voice_text": ""},
        {"id": 3, "duration": 9.50, "title": "Demo", "voice_text": ""},
        {"id": 4, "duration": 8.50, "title": "Transfo", "voice_text": ""},
        {"id": 5, "duration": 8.50, "title": "CTA", "voice_text": ""},
    ]
    print("provider =", CONFIG["provider"])
    res = generate_campaign(seqs)
    print("result =", json.dumps(res, ensure_ascii=False)[:400] if res else None)