# Site CV — Thomas Brault

Site CV interactif ouvert depuis le QR code du CV papier : une ligne d'embouteillage en 3D (Three.js) balayée par un scan LiDAR, qui se transforme en ligne de croissants surgelés au défilement, puis le parcours et le contact.

- **Une seule page** : `index.html`, sans étape de build. Three.js r128 est chargé depuis cdnjs, les polices depuis Google Fonts.
- **Glossaire** : [`CONTEXT.md`](CONTEXT.md) (scénario de défilement, phases, scans, centre de l'usine).
- **Tests** : `node --test tests/story.test.mjs` (Node 18+, aucune dépendance). Ils vérifient le scénario de défilement, le scan et l'adaptation de la qualité d'affichage sur le code réellement livré dans `index.html`.

## Voir le site en local

Ouvrir `index.html` dans un navigateur, ou servir le dossier :

```sh
python3 -m http.server 8000
```

puis ouvrir http://localhost:8000.
