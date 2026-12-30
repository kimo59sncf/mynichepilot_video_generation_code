import os, sys, unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import server


class ThemeAnimeTest(unittest.TestCase):
    def test_commande_du_rendu(self):
        cmd = server.build_command({"theme": "anime", "episode": "pilote", "format": "9x16", "voix": "edge"})
        self.assertTrue(cmd[1].endswith("produire.js"))
        self.assertEqual(cmd[2:], ["--episode=pilote", "--format=9x16"])

    def test_vieille_tele_inchangee(self):
        cmd = server.build_command({"theme": "tele", "episode": "a.json", "format": "tous"})
        self.assertEqual(cmd[1], server.TELE_SCRIPT)

    def test_absence_de_node_expliquee(self):
        with mock.patch.object(server.shutil, "which", return_value=None):
            episodes, problem = server.list_anime()
        self.assertEqual(episodes, []); self.assertIn("Node.js", problem)

    def test_pilote_liste_avec_ses_sources(self):
        episodes, problem = server.list_anime()
        if problem:
            self.skipTest(problem)
        pilote = next(e for e in episodes if e["file"] == "pilote")
        self.assertIsNone(pilote["erreur"]); self.assertEqual(len(pilote["sources"]), 2)

    def test_fiches_des_dessins_animes(self):
        self.assertTrue(server.is_cartoon("anime_pilote_9x16.mp4"))
        self.assertFalse(server.is_cartoon("MyNichePilot_Publicite.mp4"))


if __name__ == "__main__":
    unittest.main()
