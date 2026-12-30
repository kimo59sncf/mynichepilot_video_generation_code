#!/usr/bin/env python3
"""Thème « Vieille télé » : dessin animé 100 % code, piloté par un fichier JSON.

    python theme_tele.py --episode episodes/ghars_sadaqa.json --format 9x16

Aucune IA vidéo ni image. La voix utilise Piper (local) si voices/ contient un
modèle, sinon Edge-TTS (gratuit, en ligne).

Garde-fou : une réplique de type « hadith » ou « ayah » sans source ET sans
"verifie": true bloque la production.

Le personnage et la finition d'écran dérivent de Stickman Video Director
(github.com/doorlessai/stickman-video-director, licence MIT). Police : Cairo (OFL).
"""
import argparse, asyncio, glob, json, math, os, re, subprocess, sys, tempfile, wave
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, features

BASE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(BASE, "fonts", "Cairo-ExtraBold-Arabic.ttf")       # mise en forme par raqm
FONT_SAFE = os.path.join(BASE, "fonts", "DejaVuSans-Bold.ttf")          # secours : contient toutes les formes liées
FPS, SR, SS = 30, 48000, 2
FORMATS = {"16x9": (1280, 720), "9x16": (720, 1280)}
GY, SX, FOOT = 545, 850, 587            # sol, centre de la terre, pieds
LIGHTS = {                               # haut du ciel, horizon, luminosité
    "matin": ((92, 110, 160), (226, 160, 110), .85), "jour": ((60, 128, 176), (150, 190, 190), 1.0),
    "soir": ((70, 60, 110), (206, 120, 84), .72), "nuit": ((10, 16, 40), (30, 40, 78), .42)}
ACTIONS = ("repos", "marche", "seme", "arrose", "salue", "reflechit")
PLANTS = {"rien": 0, "pousse": 1, "fleur": 2, "arbre": 3}
ZOOMS = {"large": 0.0, "proche": .5, "plante": 1.0}
WHITE, GOLD, RED = (246, 249, 252), (255, 220, 140), (206, 58, 52)


class EpisodeError(ValueError):
    pass


def validate(ep):
    """Vérifie l'épisode avant toute production. Lève EpisodeError."""
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,60}", str(ep.get("id", ""))):
        raise EpisodeError("« id » manquant : lettres, chiffres, - et _ seulement.")
    if not ep.get("titre") or not ep.get("repliques"):
        raise EpisodeError("« titre » et « repliques » sont obligatoires.")
    for n, r in enumerate(ep["repliques"], 1):
        if not r.get("voix"):
            raise EpisodeError(f"Réplique {n} : texte « voix » manquant.")
        if r.get("type", "recit") not in ("recit", "hadith", "ayah"):
            raise EpisodeError(f"Réplique {n} : type inconnu.")
        if r.get("type") in ("hadith", "ayah") and not (r.get("source") and r.get("verifie") is True):
            raise EpisodeError(f"Réplique {n} : {r['type']} sans source vérifiée. Production bloquée.")
        for key, allowed in (("lumiere", (*LIGHTS, "jours")), ("plante", PLANTS), ("cadre", ZOOMS)):
            if key in r and r[key] not in allowed:
                raise EpisodeError(f"Réplique {n} : {key} « {r[key]} » inconnu. Choix : {', '.join(allowed)}.")
        for a in r.get("actions", []):
            if a not in ACTIONS:
                raise EpisodeError(f"Réplique {n} : action « {a} » inconnue. Choix : {', '.join(ACTIONS)}.")
    return ep


# ---------------------------------------------------------------- petites aides
def mix(a, b, u):
    return tuple(int(p + (q - p) * u) for p, q in zip(a, b))


def sg(t, a, b):
    u = max(0.0, min(1.0, (t - a) / max(1e-6, b - a)))
    return u * u * (3 - 2 * u)


def shape(text):
    """Arabe correct partout : raqm si présent, sinon reshaper + bidi (Windows)."""
    if features.check("raqm"):
        return text, {"direction": "rtl"}
    import arabic_reshaper
    from bidi.algorithm import get_display
    conf = arabic_reshaper.ArabicReshaper({"delete_harakat": True, "support_ligatures": False})
    return get_display(conf.reshape(text)), {}


_fonts = {}


def font(size):
    key = size, features.check("raqm")
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(FONT, size) if key[1] else ImageFont.truetype(FONT_SAFE, round(size * .84), layout_engine=ImageFont.Layout.BASIC)
    return _fonts[key]


def check_glyphs(tl):
    """Refuse de produire si une lettre manque dans la police : jamais de texte abîmé."""
    from fontTools.ttLib import TTFont
    with TTFont(FONT if features.check("raqm") else FONT_SAFE) as f:
        cmap = f.getBestCmap()
    for r in tl:
        for text in filter(None, (r["texte"], r["source"], r["etiquette"])):
            missing = sorted({c for c in shape(text)[0] if ord(c) not in cmap and not c.isspace()})
            if missing:
                raise EpisodeError(f"Lettres absentes de la police : {' '.join(missing)} dans « {text} »")


# ------------------------------------------------------------------------- voix
def synth(texts, voice, wavs):
    models = sorted(glob.glob(os.path.join(BASE, "voices", "*.onnx")))
    if models and voice != "edge":
        try:
            from piper_tts import PiperVoice, SynthesisConfig
        except ImportError:
            from piper import PiperVoice, SynthesisConfig
        pv = PiperVoice.load(models[0])
        for text, path in zip(texts, wavs):
            with wave.open(path, "wb") as w:
                pv.synthesize_wav(text, w, SynthesisConfig(length_scale=1.0, noise_scale=.5, noise_w_scale=.6))
        return "Piper : " + os.path.basename(models[0])
    import edge_tts

    async def go():
        for text, path in zip(texts, wavs):
            await edge_tts.Communicate(text, "ar-SA-HamedNeural", rate="-8%").save(path + ".mp3")
    asyncio.run(go())
    for path in wavs:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path + ".mp3", path], check=True)
    return "Edge-TTS : ar-SA-HamedNeural"


def pcm(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    a = np.frombuffer(raw, "f4").astype("f8")
    loud = np.where(np.abs(a) > .012)[0]
    if not len(loud):
        raise EpisodeError("La voix générée est vide.")
    return a[max(0, loud[0] - 600):loud[-1] + 2400]


def timeline(ep, clips):
    t, out, prev = 1.0, [], dict(lumiere="matin", plante="rien", cadre="large", actions=["marche"])
    for r, a in zip(ep["repliques"], clips):
        d = len(a) / SR
        cur = dict(prev, actions=["repos"], oiseaux=False)
        cur.update({k: r[k] for k in ("lumiere", "plante", "cadre", "actions", "oiseaux", "jour") if k in r})
        out.append(dict(cur, t0=t, t1=t + d, type=r.get("type", "recit"), etiquette=r.get("etiquette"), source=r.get("source"),
                        texte=r.get("texte") or re.sub("[\u064b-\u0652]", "", r["voix"]).rstrip(".")))
        t += d + r.get("pause", .55)
        prev = cur
    return out, t + 1.4


# ------------------------------------------------------------------------ dessin
class Pen:
    """Dessine en coordonnées du décor, à travers une caméra."""

    def __init__(self, im, cx, cy, z):
        self.d, self.z = ImageDraw.Draw(im), z * SS
        self.ox, self.oy = im.width / 2 - cx * self.z, im.height / 2 - cy * self.z

    def p(self, x, y):
        return x * self.z + self.ox, y * self.z + self.oy

    def circle(self, x, y, r, c):
        if r > 0:
            self.d.ellipse((*self.p(x - r, y - r), *self.p(x + r, y + r)), fill=c)

    def oval(self, x, y, rx, ry, c):
        self.d.ellipse((*self.p(x - rx, y - ry), *self.p(x + rx, y + ry)), fill=c)

    def rect(self, x, y, w, h, c, r=0):
        self.d.rounded_rectangle((*self.p(x, y), *self.p(x + w, y + h)), radius=r * self.z, fill=c)

    def poly(self, pts, c):
        self.d.polygon([self.p(*q) for q in pts], fill=c)

    def limb(self, pts, w, c):
        self.d.line([self.p(*q) for q in pts], fill=c, width=max(1, round(w * self.z)))
        for x, y in pts:
            self.circle(x, y, w / 2, c)


def state(tl, t):
    """État du décor à l'instant t, avec transitions douces entre répliques."""
    i = max([0] + [k for k, r in enumerate(tl) if t >= r["t0"] - .35])
    r, q = tl[i], tl[max(0, i - 1)]
    u, start = sg(t, r["t0"] - .35, r["t0"] + .9), r["t0"] - .35

    def light(name, tt, s, e):
        if name != "jours":
            return LIGHTS[name]
        c = .5 + .5 * math.cos((tt - s) / max(.1, e - s) * 2 * math.pi * 3)
        a, b = LIGHTS["nuit"], LIGHTS["jour"]
        return mix(a[0], b[0], c), mix(a[1], b[1], c), a[2] + (b[2] - a[2]) * c
    A = light("jour" if q["lumiere"] == "jours" else q["lumiere"], t, 0, 1)
    B = light(r["lumiere"], t, r["t0"], r["t1"])
    lum = mix(A[0], B[0], u), mix(A[1], B[1], u), A[2] + (B[2] - A[2]) * u
    grow = sg(t, r["t0"], max(r["t0"] + 1.4, r["t1"] - .2))
    plant = PLANTS[q["plante"]] + (PLANTS[r["plante"]] - PLANTS[q["plante"]]) * (grow if i else 1)
    zoom = ZOOMS[q["cadre"]] + (ZOOMS[r["cadre"]] - ZOOMS[q["cadre"]]) * u
    acts = r["actions"] or ["repos"]
    span = (r["t1"] - start) / len(acts)
    k = min(len(acts) - 1, max(0, int((t - start) / span)))
    day = r.get("jour", q.get("jour", 1))
    if r["lumiere"] == "jours":
        d0 = q.get("jour", 1)
        day = round(d0 + (day - d0) * max(0, min(1, (t - r["t0"]) / (r["t1"] - r["t0"]))))
    return dict(r=r, i=i, lum=lum, plant=plant, zoom=zoom, act=acts[k], at=t - start - k * span, span=span,
                bird=sg(t, r["t0"], r["t0"] + 1.6) if r["oiseaux"] else 0, day=day)


def draw_bird(p, x, y, t, c, flying):
    f = math.sin(t * 17) * 13 if flying else -4
    p.oval(x, y, 15, 9, c); p.circle(x + 13, y - 7, 7, c)
    p.poly([(x + 19, y - 9), (x + 28, y - 6), (x + 19, y - 4)], (240, 180, 70))
    p.poly([(x - 7, y - 3), (x + 7, y - 3), (x - 6, y - f - 5)], mix(c, (255, 255, 255), .3))
    p.poly([(x - 13, y), (x - 28, y - 6), (x - 25, y + 5)], c); p.circle(x + 15, y - 9, 1.6, (20, 20, 30))


def scene(tl, t, size):
    s = state(tl, t); top, bot, lu = s["lum"]; W, H = size; tall = H > W
    def tn(c): return mix((8, 12, 30), c, .25 + .75 * lu)
    im = Image.new("RGB", (W * SS, H * SS)); tree = max(0, s["plant"] - 2)
    base_z = (720 / 690 if tall else 1.0) * (1 - .12 * tree if tall else 1 - .14 * tree)
    z = base_z * (1 + (.5 if not tall else .3) * s["zoom"])
    cx = (690 if tall else 640) + (SX - 60 - 690) * s["zoom"] * (.4 if tall else .75)
    cy = (GY - 120 if tall else 360) + (GY - 113 - 360) * s["zoom"] * (.0 if tall else 1) - 60 * tree
    p = Pen(im, cx, cy, z); d = p.d; hz = p.p(0, GY)[1]
    for y in range(0, int(hz) + 1, 4):
        d.rectangle((0, y, W * SS, y + 4), fill=mix(top, bot, y / max(1, hz)))
    y0 = cy - H / 2 / z
    if lu < .6:
        for k in range(70):
            p.circle((k * 197) % 1500 - 100, y0 + (k * 83) % 520, 1.7, mix(bot, WHITE, .75 * (1 - lu)))
    # l'astre suit la lumière
    r = s["r"]
    if r["lumiere"] == "jours":
        u = ((t - r["t0"]) / (r["t1"] - r["t0"]) * 3 + .25) % 1
        ax = cx - W / 2 / z + (u * 2 % 1) * W / z; ay = y0 + 210 - math.sin((u * 2 % 1) * math.pi) * 110
        night = u >= .5
    else:
        night = lu < .5; ax = cx + (W / 2 / z) * (.62 if r["lumiere"] == "soir" else -.6)
        ay = GY - 90 if r["lumiere"] == "soir" else GY - 150 if r["lumiere"] == "matin" else y0 + 170
        prev = tl[max(0, s["i"] - 1)]["lumiere"]
        if prev != r["lumiere"]:
            ay += 260 * (1 - sg(t, r["t0"] - .35, r["t0"] + 1.6))
    if night:
        p.circle(ax, ay, 32, (232, 236, 244)); p.circle(ax + 14, ay - 8, 28, mix(top, bot, max(0, min(1, (ay - y0) / (GY - y0)))))
    else:
        p.circle(ax, ay, 44, mix((255, 196, 110), (255, 224, 140), lu))
    for k, (x, y, q) in enumerate(((120, 110, 1), (820, 60, 1.25), (480, 250, .8))):
        x = (x + t * 9) % 1500 - 100; c = mix(top, (236, 240, 240), .55 * lu)
        for dx, dy, rr in ((-38, 6, 20), (-12, -6, 28), (20, 0, 24), (44, 8, 17)):
            p.circle(x + dx * q, y0 + 60 + y + dy * q, rr * q, c)
    for col, h, ph in ((tn((92, 150, 132)), 92, .0045), (tn((66, 126, 96)), 54, .0071)):
        p.poly([(-400, GY)] + [(x, GY - h * (.72 + .28 * math.sin(x * ph + h))) for x in range(-400, 1701, 20)] + [(1700, GY)], col)
    p.rect(1080, GY - 150, 160, 150, tn((206, 176, 136))); p.poly([(1060, GY - 150), (1160, GY - 222), (1260, GY - 150)], tn((168, 74, 56)))
    p.rect(1140, GY - 80, 42, 80, tn((104, 66, 44)), 4); p.rect(1096, GY - 112, 30, 32, (255, 214, 120) if lu < .75 else tn((120, 170, 186)), 3)
    for x in range(-388, 1060, 58):
        p.rect(x, GY - 62, 15, 66, tn((196, 150, 102)), 5)
    p.rect(-400, GY - 46, 1462, 9, tn((172, 126, 82))); p.rect(-400, GY, 2100, 900, tn((78, 140, 74)))
    for k in range(170):
        x, y = (k * 137) % 1900 - 300, GY + 10 + (k * 53) % 520
        p.limb([(x, y), (x + 3, y - 9)], 2, tn((112, 176, 92)))
    wet = s["act"] == "arrose"
    p.oval(SX, GY + 35, 135, 27, tn((78, 48, 32) if wet else (112, 72, 46)))
    for k in range(12):
        p.circle(SX - 95 + k * 17, GY + 28 + (k * 7) % 18, 3, tn((146, 100, 66)))
    plant(p, s, t, tn); person(p, s, t, tn)
    if s["bird"]:
        for k, (bx, by) in enumerate(((SX - 95, GY - 205), (SX + 70, GY - 262), (SX + 150, GY + 22))):
            b = max(0, min(1, s["bird"] * 1.5 - k * .22)); b = b * b * (3 - 2 * b)
            draw_bird(p, bx - (1 - b) * 640, by - (1 - b) * 160 + (math.sin(t * 6 + k) * 3 if b >= 1 else 0), t + k, tn(((226, 226, 232), (120, 170, 220), (232, 190, 110))[k]), b < 1)
    return finish(im.point(lambda v: int(v * .84)), s, t, size)


def plant(p, s, t, tn):
    v, base = s["plant"], GY + 34; g, b, tr = min(1, v), max(0, min(1, v - 1)), max(0, min(1, v - 2))
    if v <= 0:
        return
    green, sw = tn((96, 186, 88)), math.sin(t * 1.7) * 5 * g
    if tr > 0:
        h = 150 + 120 * tr; p.poly([(SX - 9 - 13 * tr, base), (SX + 9 + 13 * tr, base), (SX + 6 + 4 * tr + sw * .4, base - h), (SX - 6 - 4 * tr + sw * .4, base - h)], tn((122, 82, 52)))
        for dx, dy, r, k in ((-78, 6, 62, 0), (80, 0, 64, 0), (-34, -58, 72, .12), (40, -64, 70, .12), (0, -8, 78, .2)):
            p.circle(SX + sw + dx * tr ** .6, base - h + dy * tr ** .6, r * tr ** .6, mix(tn((62, 138, 74)), tn((150, 214, 110)), k + .12))
        if tr > .6:
            f = (tr - .6) / .4
            for dx, dy in ((-92, 20), (-48, -52), (8, 22), (52, -70), (96, 14), (30, -18), (-22, -96)):
                p.circle(SX + sw + dx, base - h + dy, 11 * f, tn((228, 84, 70)))
        return
    h = 150 * g + 75 * b; p.limb([(SX, base), (SX + sw * .4, base - h * .5), (SX + sw, base - h)], 10, green)
    for q in (-1, 1):
        L = 74 * sg(g, .4, 1); y = base - h * (.55 if q < 0 else .68)
        if L > 4:
            e = 34 * L / 74
            p.poly([(SX, y), (SX + q * L * .35, y - e), (SX + q * L * .8, y - e), (SX + q * L, y - e / 2), (SX + q * L * .6, y + 6)], mix(green, tn((190, 240, 130)), .25 if q > 0 else 0))
    if b > 0:
        for k in range(7):
            a = k * 2 * math.pi / 7 + t * .05; p.circle(SX + sw + math.cos(a) * 30 * b, base - h + math.sin(a) * 30 * b, 19 * b, tn((232, 96, 120)))
        p.circle(SX + sw, base - h, 18 * b, tn((255, 212, 96)))
    else:
        p.circle(SX + sw, base - h, 10 * g, tn((140, 214, 110)))


def person(p, s, t, tn):
    act, at, span, z = s["act"], s["at"], s["span"], 2.05
    skin, tunic, pants, boot = tn((244, 226, 204)), tn((226, 140, 58)), tn((52, 84, 132)), tn((92, 56, 40))
    walk = act == "marche"; x = 500 - (300 * (1 - sg(at, 0, span * .85)) if walk else 0); amp = 1 if walk and at < span * .84 else 0
    pour = sg(at, .25, .7) * (1 - sg(at, span - .4, span)) if act == "arrose" else 0
    up = {"repos": .1, "marche": .25, "seme": .75, "arrose": .55 + .4 * pour, "salue": .95, "reflechit": .5}[act]
    if act in ("salue", "seme", "reflechit"):
        up = .1 + (up - .1) * sg(at, 0, .5)
    if act == "salue":
        up += math.sin(t * 6) * .04
    ph = t * 9; st = math.sin(ph) * 16 * amp; la, lb = max(0, -math.cos(ph)) * 7 * amp, max(0, math.cos(ph)) * 7 * amp
    p.rect(x - 60, FOOT - 6, 125, 14, tn((52, 100, 56)), 7)
    for hx, dx, l, c in ((3, 4 - st, lb, mix(pants, (0, 0, 0), .28)), (-2, -2 + st, la, pants)):
        p.limb([(x + hx * z, FOOT - 68 * z), (x + dx * z, FOOT - (9 + l) * z)], 13.5 * z, c)
        p.limb([(x + dx * z, FOOT - (5 + l) * z), (x + (dx + 9) * z, FOOT - (5 + l) * z)], 10 * z, boot)
    breath = math.sin(t * 2) * .6
    p.rect(x - 15 * z, FOOT - (132 + breath) * z, 30 * z, (76 + breath) * z, tunic, 12 * z)
    p.rect(x - 15 * z, FOOT - 76 * z, 30 * z, 6 * z, mix(tunic, (0, 0, 0), .35))
    tilt = 5 * sg(at, 0, .6) if act == "reflechit" else 0
    p.circle(x + tilt * z, FOOT - (160 + breath - tilt * .4) * z, 18.5 * z, skin)
    lerp = lambda a, b: a + (b - a) * up
    sx, sy = x + z, FOOT - 116 * z; ex, ey = sx + lerp(7, 22) * z, sy + lerp(26, -6) * z; hx, hy = ex + lerp(5, 22) * z, ey + lerp(20, -24) * z
    if act == "reflechit":
        k = sg(at, 0, .5); hx, hy = hx + (x + 14 * z - hx) * k, hy + (FOOT - 143 * z - hy) * k
    p.limb([(sx, sy), (ex, ey), (hx, hy)], 15.5 * z, mix(tunic, (0, 0, 0), .45)); p.limb([(sx, sy), (ex, ey)], 11 * z, mix(tunic, WHITE, .12)); p.limb([(ex, ey), (hx, hy)], 9.5 * z, skin)
    if act == "seme":
        u = sg(at, span * .35, span * .8)
        if u < 1:
            p.circle(hx + 12 + (SX - hx - 12) * u, hy + (GY + 34 - hy) * u * u, 9, GOLD)
    if act == "arrose":
        a = .55 * pour; co, si = math.cos(a) * 1.75, math.sin(a) * 1.75; R = lambda u, v: (hx + u * co - v * si, hy + u * si + v * co); red = tn(RED)
        p.limb([R(44, 34), R(80, 2)], 12, red); p.poly([R(2, 4), R(48, 4), R(44, 44), R(6, 44)], red)
        p.limb([R(4, 14), R(47, 14)], 4, tn((240, 120, 100))); p.limb([R(72, -5), R(89, 11)], 7, tn((240, 190, 120))); p.limb([R(2, 4), R(10, -16), R(38, -16), R(48, 4)], 5.5, red)
        if .6 < at < span - .3:
            nx, ny = R(83, 4)
            for k in range(26):
                u = (t * 2.1 + k / 26) % 1; p.circle(nx + u * 44 + (k % 5 - 2) * 7, ny + u * u * (GY + 34 - ny), 4.5, mix((120, 200, 240), (210, 240, 255), k % 3 / 3))


def wrap(text, size, width):
    lines, cur = [], ""
    for w in text.split():
        trial = (cur + " " + w).strip(); s, k = shape(trial)
        if cur and font(size).getlength(s, **k) > width:
            lines.append(cur); cur = w
        else:
            cur = trial
    return lines + [cur]


def label(d, text, x, y, size, color, anchor="mm", stroke=8):
    s, k = shape(text)
    d.text((x, y), s, font=font(size), fill=color, anchor=anchor, stroke_width=stroke, stroke_fill=(10, 16, 24), **k)


def finish(im, s, t, size):
    W, H = size; d = ImageDraw.Draw(im); w, h = W * SS, H * SS; tall = H > W
    r = s["r"]; holy = r["type"] != "recit"
    if r["etiquette"] or (s["day"] and s["day"] > 1):
        ar = r["etiquette"] or "اليوم " + str(s["day"]).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")); x0 = 60 * SS; y0 = (110 if tall else 48) * SS
        d.rounded_rectangle((x0, y0, x0 + 200 * SS, y0 + 58 * SS), radius=24, fill=(12, 20, 30)); label(d, ar, x0 + 100 * SS, y0 + 28 * SS, 60, WHITE, stroke=0)
    if r["t0"] - .05 <= t <= r["t1"] + .4:
        fs = (92 if holy else 88) if tall else 92; rows = wrap(r["texte"], fs, w * (.84 if tall else .86)); lh = fs * 1.55
        cy = h * (.775 if tall else .905) - (len(rows) - 1) * lh / 2 * (1 if tall else 2)
        if holy and r["source"]:
            cy -= 0 if tall else 60
            label(d, r["source"], w / 2, cy + len(rows) * lh - lh * .1, 50, WHITE, stroke=6)
        for k, row in enumerate(rows):
            label(d, row, w / 2, cy + k * lh, fs, GOLD if holy else WHITE)
    # finition d'écran ancien
    a = im.resize(size, Image.BILINEAR); src = np.asarray(a, "f4")
    glow = np.asarray(a.filter(ImageFilter.GaussianBlur(3.6)), "f4") * .24 + np.asarray(a.filter(ImageFilter.GaussianBlur(12)), "f4") * .085
    out = np.stack([np.roll(src[..., 0], 2, 1), src[..., 1], np.roll(src[..., 2], -2, 1)], 2) + glow
    yy, xx = np.mgrid[0:H, 0:W]; rx, ry = xx / (W / 2) - 1, yy / (H / 2) - 1
    out *= (np.where(yy % 2 == 0, 1, .905) * np.clip(1 - .18 * (.75 * rx * rx + .95 * ry * ry), .72, 1))[..., None]
    m = Image.new("L", size); ImageDraw.Draw(m).rounded_rectangle((5, 5, W - 6, H - 6), radius=24, fill=255)
    return Image.fromarray(np.clip(out * (np.asarray(m, "f4") / 255)[..., None], 0, 255).astype("u1"))


# ------------------------------------------------------------------ son et rendu
def soundtrack(tl, clips, total, path):
    n = int(total * SR); t = np.arange(n) / SR; rnd = np.random.default_rng(1); voice, bed = np.zeros(n), np.zeros(n)
    for r, a in zip(tl, clips):
        i = int(r["t0"] * SR); m = min(len(a), n - i); voice[i:i + m] += a[:m] / np.abs(a).max() * .8
    # nappe douce sans instrument à cordes ni percussion
    for f, g in ((110, .5), (165, .3), (220, .2)):
        bed += np.sin(2 * np.pi * f * t + rnd.random() * 6) * g * (.6 + .4 * np.sin(2 * np.pi * t / (11 + f % 7)))
    bed *= .012
    noise = np.convolve(rnd.standard_normal(n), np.ones(9) / 9, "same")
    for r in tl:
        acts = r["actions"] or ["repos"]; st = r["t0"] - .35; span = (r["t1"] - st) / len(acts)
        for k, a in enumerate(acts):
            if a == "arrose":
                i, j = int((st + k * span + .6) * SR), min(n, int((st + (k + 1) * span - .3) * SR))
                if j > i:
                    e = np.minimum(1, np.minimum(np.arange(j - i), np.arange(j - i)[::-1]) / (.15 * SR)); bed[i:j] += noise[i:j] * .05 * e
        if r["oiseaux"]:
            for q in range(5):
                i = int((r["t0"] + .8 + q * .42) * SR); m = min(int(.11 * SR), n - i)
                if m > 0:
                    u = np.arange(m) / SR; bed[i:i + m] += np.sin(2 * np.pi * (2600 * u + 5200 * u * u * (1 if q % 2 else -1))) * np.sin(np.pi * u / (m / SR)) * .035
    y = voice + bed; y *= np.minimum(1, t / .4) * np.minimum(1, (total - t) / .8); y /= max(1, np.abs(y).max() * 1.03)
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32000).astype("<i2").tobytes())


def render_part(job):
    tl, total, size, a, b, path = job; out = (1920, 1080) if size[0] > size[1] else (1080, 1920)
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % size, "-r", str(FPS), "-i", "-",
                          "-vf", "scale=%d:%d:flags=lanczos" % out, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", path], stdin=subprocess.PIPE)
    for f in range(a, b):
        t = f / FPS; im = scene(tl, t, size); k = min(1, t / .5, (total - t) / .6)
        p.stdin.write((im.point(lambda v: int(v * max(0, k))) if k < 1 else im).tobytes())
    p.stdin.close()
    if p.wait():
        raise RuntimeError("FFmpeg a échoué pendant le rendu.")
    return path


def fiche(ep, name):
    src = [r["source"] for r in ep["repliques"] if r.get("source")]
    tags = ep.get("hashtags", [])
    return dict(video=name, statut="a_valider", titre=ep["titre"], description=ep.get("description", ""), sources=list(dict.fromkeys(src)), hashtags=tags)


def produce(ep, fmt, outdir, voice="auto", stills=None):
    validate(ep); size = FORMATS[fmt]; os.makedirs(outdir, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        wavs = [os.path.join(tmp, f"v{i}.wav") for i in range(len(ep["repliques"]))]
        print(">>> Synthèse vocale de", len(wavs), "répliques", flush=True); print("ℹ", synth([r["voix"] for r in ep["repliques"]], voice, wavs), flush=True)
        clips = [pcm(w) for w in wavs]; tl, total = timeline(ep, clips); check_glyphs(tl)
        if stills is not None:
            for t in stills or [round((r["t0"] + r["t1"]) / 2, 2) for r in tl]:
                scene(tl, t, size).save(os.path.join(outdir, f"{ep['id']}_{fmt}_{t:06.2f}.png"))
            return None
        print(">>> Mixage de la bande son", flush=True); snd = os.path.join(tmp, "s.wav"); soundtrack(tl, clips, total, snd)
        frames = int(total * FPS); cores = max(1, os.cpu_count() or 1); step = math.ceil(frames / (cores * 3)); jobs = [(tl, total, size, a, min(frames, a + step), os.path.join(tmp, f"p{a:06d}.mp4")) for a in range(0, frames, step)]
        print(f">>> Rendu de {frames} images ({total:.1f} s, {fmt})", flush=True); parts = []
        with ProcessPoolExecutor(cores) as pool:
            for path in pool.map(render_part, jobs):
                parts.append(path); print(f"ℹ Rendu {round(100 * len(parts) / len(jobs))} %", flush=True)
        lst = os.path.join(tmp, "l.txt"); open(lst, "w", encoding="utf-8").write("".join("file '%s'\n" % q.replace("\\", "/") for q in parts))
        name = f"tele_{ep['id']}_{fmt}.mp4"; tmpout = os.path.join(outdir, name + ".part.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-i", snd, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "loudnorm=I=-15:TP=-1.5,aresample=48000", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", tmpout], check=True)
        os.replace(tmpout, os.path.join(outdir, name))
    with open(os.path.join(outdir, name[:-4] + ".json"), "w", encoding="utf-8") as fh:
        json.dump(fiche(ep, name), fh, ensure_ascii=False, indent=2)
    print("✔ Vidéo prête :", name, flush=True)
    return name


def main():
    a = argparse.ArgumentParser(description=__doc__); a.add_argument("--episode", required=True); a.add_argument("--format", default="9x16", choices=[*FORMATS, "tous"])
    a.add_argument("--output-dir", default=os.path.join(BASE, "output")); a.add_argument("--voice", default="auto", choices=["auto", "edge"]); a.add_argument("--stills", nargs="*", type=float)
    o = a.parse_args()
    try:
        ep = json.load(open(o.episode, encoding="utf-8"))
        for f in FORMATS if o.format == "tous" else [o.format]:
            produce(ep, f, o.output_dir, o.voice, o.stills)
    except (EpisodeError, json.JSONDecodeError, OSError) as exc:
        print("✖", exc, flush=True); return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
