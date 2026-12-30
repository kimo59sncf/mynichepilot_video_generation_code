import copy, json, os, sys, unittest
from unittest import mock

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE)
import numpy as np
import theme_tele as tele

with open(os.path.join(BASE, "episodes", "ghars_sadaqa.json"), encoding="utf-8") as fh:
    EP = json.load(fh)


class ThemeTeleTest(unittest.TestCase):
    def test_episode_valide(self):
        self.assertIs(tele.validate(EP), EP)

    def test_citation_sans_source_ou_non_verifiee_est_bloquee(self):
        for kind in ("hadith", "ayah"):
            for change in ({"source": ""}, {"verifie": False}, {"verifie": "oui"}):
                ep = copy.deepcopy(EP); ep["repliques"][5].update(type=kind, **change)
                with self.assertRaises(tele.EpisodeError):
                    tele.validate(ep)

    def test_valeurs_inconnues_et_id_dangereux(self):
        for change in (lambda e: e["repliques"][0].update(actions=["vole"]), lambda e: e["repliques"][0].update(lumiere="x"), lambda e: e.update(id="../x")):
            ep = copy.deepcopy(EP); change(ep)
            with self.assertRaises(tele.EpisodeError):
                tele.validate(ep)

    def test_images_dans_les_deux_formats(self):
        tl, total = tele.timeline(EP, [np.ones(tele.SR * 2)] * len(EP["repliques"]))
        for size in tele.FORMATS.values():
            self.assertEqual(tele.scene(tl, total / 2, size).size, size)

    def test_arabe_sans_raqm(self):
        with mock.patch.object(tele.features, "check", return_value=False):
            text, opts = tele.shape("زرع بذرة")
            tl, _ = tele.timeline(EP, [np.ones(tele.SR)] * len(EP["repliques"]))
            tele.check_glyphs(tl)
        self.assertEqual(opts, {}); self.assertNotEqual(text, "زرع بذرة")
        tele.check_glyphs(tl)
        tl[0]["texte"] = "漢"
        with self.assertRaises(tele.EpisodeError):
            tele.check_glyphs(tl)


if __name__ == "__main__":
    unittest.main()
