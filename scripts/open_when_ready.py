#!/usr/bin/env python3
"""Ouvre le navigateur uniquement lorsque l'API MyNichePilot est disponible."""

import argparse
import json
import time
import urllib.request
import urllib.error
import webbrowser

APPLICATION_ID = "MyNichePilot"


def wait_until_ready(base_url, timeout=45):
    """Retourne la santé de MyNichePilot ou lève une erreur claire."""
    health_url = base_url.rstrip("/") + "/api/health"
    deadline = time.monotonic() + timeout
    last_error = "aucune réponse"
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(health_url, timeout=10) as response:
                payload = json.load(response)
            if payload.get("application") == APPLICATION_ID:
                return payload
            last_error = "une autre application répond sur ce port"
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            last_error = str(exc)
        time.sleep(0.5)
    raise RuntimeError(
        f"MyNichePilot n'est pas disponible sur {base_url} ({last_error}). "
        "Vérifie que le port est libre et que server.py a démarré correctement."
    )


def main():
    parser = argparse.ArgumentParser(description="Attend l'API MyNichePilot avant d'ouvrir le studio.")
    parser.add_argument("url", help="URL du studio, par exemple http://127.0.0.1:47631")
    parser.add_argument("--timeout", type=int, default=45)
    parser.add_argument("--no-open", action="store_true", help="Vérifie sans ouvrir le navigateur")
    args = parser.parse_args()
    wait_until_ready(args.url, timeout=args.timeout)
    print(f"API MyNichePilot disponible : {args.url}")
    if not args.no_open:
        webbrowser.open(args.url)


if __name__ == "__main__":
    main()
