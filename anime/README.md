# Style « Anime familial » (التربية السليمة)

Dans MyNichePilot : onglet **Dessin animé**, style **Anime familial**. Il faut Node.js 22 ou plus ;
`launch_interface.bat` installe le reste. À la main : `npm ci` dans ce dossier.

- **Voix Edge** : naturelles et gratuites, mais internet est nécessaire et le service n'est pas officiel.
- **Voix Kareem** : hors ligne, après `npm run setup`.
- **Version en ligne** : le même studio, sans serveur (dossier `enligne/`). `node tools/en-ligne.js <bibliothèques>` la prépare dans `out/en-ligne`
  (page d'accueil : style « Vieille télé », `anime.html` : style « Anime familial »)
  à partir des paquets npm `@diffusionstudio/piper-wasm`, `onnxruntime-web@1.20.1` et `mediabunny`, décompressés dans `piper-wasm/`, `onnx/` et `mediabunny/`.
- Pour écrire ou modifier un épisode : `npm run studio`, puis http://localhost:4321.

Fabrique des épisodes animés 2D en arabe, sur votre ordinateur, sans abonnement.

## Installer
Il faut [Node.js 22](https://nodejs.org) et [ffmpeg](https://ffmpeg.org). Puis, dans ce dossier :

    npm install
    npm run setup     # télécharge la voix arabe (67 Mo)
    npm run studio    # ouvre http://localhost:4321

## Faire un épisode
1. « Nouvel épisode », puis ajoutez des scènes et des plans.
2. Écrivez les répliques avec leurs voyelles (تشكيل) : la voix prononce mieux.
3. Remplacez les voix de synthèse par de vraies voix : bouton « Enregistrer ma voix » ou import d'un fichier.
4. « Exporter en MP4 ». Seules les scènes modifiées sont recalculées.

Sans la page : `npm run render -- pilote` (ajoutez `--sans-sous-titres` si besoin). Le film et le fichier `.srt` sont dans `out/`.

## Où sont les choses
- `episodes/<nom>/episode.json` : le scénario ; `voices/` : vos enregistrements.
- `series/cast.json` : noms et réglages de voix. `engine/characters.js` : dessin des personnages.
- `engine/backgrounds.js` : décors (salon, chambre, cuisine, parc, ciel, motif).

## Avant de publier
- Faire relire les citations religieuses par une personne compétente. Le studio exige une source, il ne vérifie pas l'exactitude.
- Vérifier les droits de la voix de synthèse « kareem » : sa fiche renvoie à https://github.com/AliMokhammad/arabicttstrain/ sans nommer de licence.
- Polices Cairo et Amiri : licence libre OFL. Bruitages et fredonnements : créés par le studio, sans instrument.

## Créer avec l'IA (version en ligne)

On colle une idée, un hadith ou un script : `engine/ia.js` demande à Claude les répliques, les décors et les objets sous forme de données,
les nettoie, puis `engine/scene.js` les dessine. Décors, objets et personnages prêts : `engine/bibliotheque.js`. Gestes : `engine/personnage.js`.
Une citation doit figurer mot pour mot dans le texte collé et reste bloquée tant qu'une personne ne l'a pas vérifiée.

## Langues et voix (version en ligne)

Arabe ou français, voix d'homme ou de femme (`engine/parole.js`). La page calcule elle-même une voix Piper : Kareem en arabe,
SIWIS (CC BY 4.0) et UPMC Pierre (CC BY-SA 4.0) en français : c'est la voix provisoire. Le bouton « Voix » propose des voix naturelles
(`TIMBRES`), utilisées quand toutes les répliques non enregistrées sont préparées par `node tools/voix-naturelles.js --toutes episode.json`.