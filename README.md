# Liseuse Dactylo

Une machine à écrire et une liseuse dans le navigateur, sur ordinateur, tablette et mobile. Aucune dépendance, aucun compte : tout reste sur l'appareil.

## Lancer

Ouvrir `index.html`, ou servir le dossier pour pouvoir l'installer et l'utiliser hors ligne :

```bash
python3 -m http.server 8000
```

Pour la mettre en ligne, déposer le dossier tel quel sur n'importe quel hébergement statique en HTTPS (GitHub Pages, Vercel…).

## Installer

Bouton « Installer l'application » dans Réglages, ou menu Partager de Safari puis « Sur l'écran d'accueil » sur iPhone et iPad.

## La machine

- **Frappe** : clavier dessiné (AZERTY ou QWERTY) ou clavier physique. Sur l'écran, glisser une touche vers le bas donne son petit caractère, rester appuyé ouvre les accents.
- **Feuille** : toucher le papier place la tête, le glisser fait tourner le cylindre. Formats A4, A5, Lettre, Carte.
- **Ruban** : quatre encres, trois caractères, touche effacer classique ou rature avec un « x ».
- **Son** : quatre machines, sonnette de marge, retour du chariot, ambiances (pluie, cheminée, vent). Vrais enregistrements CC0, voir [`SONS.md`](SONS.md).
- **Boîte** : toutes les feuilles, export en texte, image, impression ou PDF.

## La liseuse

Livres EPUB (sans DRM), TXT et Markdown, et les feuilles tapées. Taille, interligne, quatre papiers, chapitres, reprise à la dernière page, lecture à voix haute par une voix naturelle (dix timbres). Les images des EPUB et les PDF ne sont pas pris en charge.

## La voix

La voix naturelle est [Supertonic 3](https://github.com/supertone-inc/supertonic), calculée dans le navigateur. Au premier usage, `js/voix-worker.js` télécharge environ 150 Mo depuis jsDelivr (ou unpkg), vérifie leur empreinte et les garde sur l'appareil. Aucun texte n'est envoyé. Les en-têtes de `vercel.json` permettent d'utiliser plusieurs cœurs ; sans eux, la voix marche aussi, plus lentement. Ouverte sans serveur ou dans une autre langue que celles du modèle, la liseuse utilise la voix de l'appareil.

Licences : code Supertonic en MIT, modèle en OpenRAIL-M (usages nuisibles interdits), ONNX Runtime (`js/ort/`) en MIT, © Microsoft Corporation.

## Fichiers

| Fichier | Rôle |
|---|---|
| `js/machine.js` | mise en page du texte et dessin de la machine |
| `js/keyboard.js` | clavier à l'écran |
| `js/audio.js`, `js/samples.js`, `js/ambiances.js` | sons, enregistrements |
| `js/reader.js`, `js/import.js` | liseuse et ouverture des livres |
| `js/voix.js`, `js/voix-worker.js` | voix de lecture |
| `js/scene3d.js` | 3D de l'accueil et de l'étagère, compilée depuis `outils/scene3d.mjs`, `etagere.mjs`, `machine.mjs` et `base.mjs` ([three.js](https://threejs.org), MIT) avec `npx esbuild outils/scene3d.mjs --bundle --minify --format=iife --outfile=js/scene3d.js` |
| `js/store.js` | sauvegarde locale |
| `js/main.js` | barre d'outils, panneaux, clavier physique |
| `sw.js` | hors ligne (changer `CACHE` quand un fichier est ajouté) |

Licences des polices : [`fonts/LICENCES.md`](fonts/LICENCES.md).
