import io
import json
import unittest
from contextlib import contextmanager
from unittest.mock import patch

from scripts.open_when_ready import wait_until_ready


class OpenWhenReadyTests(unittest.TestCase):
    @staticmethod
    def response(payload):
        @contextmanager
        def fake_response(*args, **kwargs):
            yield io.BytesIO(json.dumps(payload).encode("utf-8"))
        return fake_response

    def test_accepts_mynichepilot_api(self):
        with patch("urllib.request.urlopen", self.response({"application": "MyNichePilot"})):
            health = wait_until_ready("http://127.0.0.1:47631", timeout=1)
        self.assertEqual(health["application"], "MyNichePilot")

    def test_rejects_another_application_on_same_port(self):
        with patch("urllib.request.urlopen", self.response({"application": "AutreApplication"})):
            with self.assertRaisesRegex(RuntimeError, "autre application"):
                wait_until_ready("http://127.0.0.1:47631", timeout=0.01)


if __name__ == "__main__":
    unittest.main()
