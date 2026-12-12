import copy
import json
import os
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np

import generate_video_mynichepilot as video


class VideoGeneratorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        video.init_assets()

    def setUp(self):
        self.original_sequences = copy.deepcopy(video.SEQUENCES_CONFIG)
        self.original_subtitles = dict(video._DYNAMIC_SUBTITLES)

    def tearDown(self):
        video.SEQUENCES_CONFIG[:] = self.original_sequences
        video._DYNAMIC_SUBTITLES.clear()
        video._DYNAMIC_SUBTITLES.update(self.original_subtitles)

    def test_dynamic_campaign_frame_uses_custom_visual_content(self):
        config = video.SEQUENCES_CONFIG[0]
        config["visual_headline"] = "Apprendre la poterie simplement"
        config["visual_points"] = ["Choisir son argile", "Centrer la terre", "Cuire sa première pièce"]
        video.set_dynamic_subtitles(1, "Une voix off personnalisée pour ce sujet.", config["duration"])
        frame = video.render_dynamic_campaign_frame(1, 2.0)
        self.assertIsNotNone(frame)
        self.assertEqual(frame.size, (video.WIDTH, video.HEIGHT))
        self.assertEqual(frame.mode, "RGB")

    def test_static_template_remains_available(self):
        video.SEQUENCES_CONFIG[0].pop("visual_headline", None)
        self.assertIsNone(video.render_dynamic_campaign_frame(1, 0.0))

    def test_master_requires_exactly_five_clips(self):
        with tempfile.TemporaryDirectory() as output_dir:
            with self.assertRaisesRegex(ValueError, "5 requis"):
                video.concatenate_master_video(["sequence_1.mp4"], output_dir)

    def test_master_rejects_video_shorter_than_thirty_seconds(self):
        metadata = {
            "format": {"duration": "12.0"},
            "streams": [{"codec_type": "video"}, {"codec_type": "audio"}],
        }
        with patch.object(video.subprocess, "run", return_value=SimpleNamespace(stdout=json.dumps(metadata))):
            with self.assertRaisesRegex(RuntimeError, "au moins 30 secondes"):
                video.validate_master_video("court.mp4", 12.0)

    def test_silent_voice_is_rejected_before_video_encoding(self):
        with tempfile.TemporaryDirectory() as work_dir:
            voice_path = os.path.join(work_dir, "sequence_1_hook_voice.wav")
            open(voice_path, "wb").close()

            def fake_load(path):
                if path.endswith("_voice.wav"):
                    return np.zeros(video.SAMPLE_RATE, dtype=np.float32)
                return np.ones(video.SAMPLE_RATE, dtype=np.float32) * 0.1

            with patch.object(video, "synthesize_sfx", return_value={}), \
                 patch.object(video, "synthesize_tech_music", return_value=None), \
                 patch.object(video, "load_wav_as_float", side_effect=fake_load):
                with self.assertRaisesRegex(RuntimeError, "voix off générée est silencieuse"):
                    video.mix_audio_tracks(work_dir, target_sequence_id=1)


if __name__ == "__main__":
    unittest.main()
