# Thème « Vieille télé »

(Le style « Anime familial » a ses propres épisodes : voir `anime/README.md`.)

Un épisode = un fichier `.json` dans ce dossier. Production depuis l'onglet **Dessin animé**, ou :

    python theme_tele.py --episode episodes/ghars_sadaqa.json --format tous

| Champ d'une réplique | Valeurs |
|---|---|
| `voix` | texte lu, avec voyelles. Écrire `هْ` à la place de `ة` en fin de phrase |
| `texte` | texte affiché |
| `type` | `recit`, `hadith`, `ayah` |
| `source` + `verifie: true` | obligatoires pour `hadith` et `ayah`, sinon la production est bloquée |
| `lumiere` | `matin`, `jour`, `soir`, `nuit`, `jours` (les jours défilent) |
| `plante` | `rien`, `pousse`, `fleur`, `arbre` |
| `actions` | `repos`, `marche`, `seme`, `arrose`, `salue`, `reflechit` |
| `cadre` | `large`, `proche`, `plante` |
| `oiseaux`, `jour`, `etiquette`, `pause` | facultatifs |

Voix locale : placer `ar_JO-kareem-medium.onnx` et son `.onnx.json` dans `voices/`.
Sans ce modèle, la voix gratuite Edge-TTS `ar-SA-HamedNeural` est utilisée (internet nécessaire).
