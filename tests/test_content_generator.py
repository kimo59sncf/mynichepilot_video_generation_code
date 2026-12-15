import json
import os
import tempfile
import unittest
from unittest.mock import patch

import content_generator as cg
import server


class ContentGeneratorTests(unittest.TestCase):
    def setUp(self):
        self.config = dict(cg.CONFIG)
        cg.CONFIG.update({
            "provider": "llm",
            "openai_api_key": "test-key",
            "openai_base_url": "https://llm.example/v1",
            "openai_model": "test-model",
            "openai_temperature": "",
        })

    def tearDown(self):
        cg.CONFIG.clear()
        cg.CONFIG.update(self.config)

    @staticmethod
    def response(payload):
        return {"choices": [{"message": {"content": json.dumps(payload, ensure_ascii=False)}}]}

    def test_custom_topic_is_sent_to_llm(self):
        captured = {}
        campaign = {"sequences": [{"id": 1, "title": "Sujet test", "voice_text": "Voix test"}]}

        def fake_post(url, payload, headers, timeout=60):
            captured.update(payload)
            return self.response(campaign)

        with patch.object(cg, "_post_json", side_effect=fake_post):
            result = cg.generate_campaign([{"id": 1, "duration": 8.6}], topic="Apprendre la poterie")
        self.assertEqual(result, campaign)
        self.assertIn("Apprendre la poterie", captured["messages"][1]["content"])
        self.assertIn("Ne mentionne pas MyNichePilot", captured["messages"][1]["content"])
        self.assertNotIn("score 94/100", captured["messages"][1]["content"])
        self.assertEqual(captured["model"], "test-model")

    def test_missing_llm_configuration_is_explicit(self):
        cg.CONFIG["openai_api_key"] = ""
        with self.assertRaisesRegex(cg.ContentGenerationError, "LLM non configuré"):
            cg.suggest_topics("Cuisine")

    def test_invalid_llm_json_is_rejected(self):
        with patch.object(cg, "_post_json", return_value={"choices": [{"message": {"content": "pas du JSON"}}]}):
            with self.assertRaisesRegex(cg.ContentGenerationError, "JSON valide"):
                cg.suggest_topics("Cuisine")

    def test_topic_suggestions_are_normalized(self):
        payload = {"topics": [
            {"title": "Premier sujet", "angle": "Angle concret", "hook": "Et si tu testais ?"},
            "Deuxième sujet",
        ]}
        with patch.object(cg, "_post_json", return_value=self.response(payload)):
            result = cg.suggest_topics("Artisanat", "Débutants")
        self.assertEqual(result["context"], "Artisanat")
        self.assertEqual(len(result["topics"]), 2)
        self.assertEqual(result["topics"][0]["hook"], "Et si tu testais ?")
        self.assertEqual(result["topics"][1]["title"], "Deuxième sujet")

    def test_weekly_calendar_contains_seven_ordered_posts(self):
        payload = {"posts": [
            {"topic": f"Sujet {index}", "title": f"Titre {index}", "hook": "Accroche", "format": "TikTok"}
            for index in range(7)
        ]}
        with patch.object(cg, "_post_json", return_value=self.response(payload)):
            result = cg.generate_weekly_calendar("Artisanat", start_date="2026-12-07")
        self.assertEqual(len(result["posts"]), 7)
        self.assertEqual(result["posts"][0]["day"], "Lundi")
        self.assertEqual(result["posts"][0]["date"], "2026-12-07")
        self.assertEqual(result["posts"][-1]["day"], "Dimanche")
        self.assertEqual(result["posts"][-1]["date"], "2026-12-13")

    def test_weekly_calendar_rejects_incomplete_response(self):
        with patch.object(cg, "_post_json", return_value=self.response({"posts": [{"topic": "Un seul"}]})):
            with self.assertRaisesRegex(cg.ContentGenerationError, "sept publications"):
                cg.generate_weekly_calendar("Artisanat")

    def test_server_command_contains_custom_topic(self):
        command = server.build_command({
            "output_dir": "out", "work_dir": "work", "variation": "llm", "topic": "Sujet personnalisé",
        })
        self.assertIn("--variation", command)
        self.assertEqual(command[command.index("--variation") + 1], "llm")
        self.assertEqual(command[command.index("--topic") + 1], "Sujet personnalisé")


    def test_master_video_is_listed_before_sequence_clips(self):
        with tempfile.TemporaryDirectory() as output_dir:
            for name in ("sequence_1_hook.mp4", "MyNichePilot_Publicite_Officielle_9x16.mp4"):
                with open(os.path.join(output_dir, name), "wb") as stream:
                    stream.write(b"test")
            with patch.object(server, "OUTPUT_DIR", output_dir):
                videos = server.list_videos()
        self.assertTrue(videos[0]["is_master"])
        self.assertEqual(videos[0]["name"], "MyNichePilot_Publicite_Officielle_9x16.mp4")


    def test_unavailable_saas_explicitly_falls_back_to_llm(self):
        with patch.object(server, "saas_available", return_value=False), \
             patch.object(server, "llm_configured", return_value=True):
            provider, notice, error = server.resolve_content_provider("saas")
        self.assertEqual(provider, "llm")
        self.assertIn("SaaS indisponible", notice)
        self.assertIsNone(error)


if __name__ == "__main__":
    unittest.main()
