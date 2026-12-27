# Site CV — Thomas Brault

Portfolio et CV interactif ouvert depuis le QR code du CV papier : trois modèles CAO en 3D (Three.js) balayés par un scan LiDAR (plateforme acier à deux étages, portique de palettisation inox, convoyeur élévateur agroalimentaire), que trois boutons font passer de l'un à l'autre en nuage de points, puis les projets, le parcours et le contact. Chaque projet a sa page de détails (`projet.html`) : modèle 3D détaillé (maillage complet de la CAO, vis et câbles compris) à manipuler et fiche technique.

- **Une seule page** : `index.html`, sans étape de build. Three.js r128 est chargé depuis cdnjs, les polices depuis Google Fonts.
- **Glossaire** : [`CONTEXT.md`](CONTEXT.md) (sélecteur de modèles, transitions, scans, centre de l'usine).
- **En ligne** : https://thomasbrt1.github.io/CV-NUM/
- **Trafic** : https://thomasbrt1.github.io/CV-NUM/stats.html, tableau de bord des visites (GoatCounter) : visiteurs, scans du QR code, clics dans le PDF, contacts. Il demande une clé API GoatCounter en lecture seule ; sans elle, rien ne s'affiche. Son fond Halftone (uibrik) se reconstruit avec `npm install && npm run build` dans `stats-bg/`, qui régénère `stats-bg.js` et `stats-bg.css`.
- **Tests** : `node --test tests/story.test.mjs` (Node 18+, aucune dépendance). Ils vérifient l'intro, les transitions entre modèles, le scan et l'adaptation de la qualité d'affichage sur le code réellement livré dans `index.html`.

## Voir le site en local

Ouvrir `index.html` dans un navigateur, ou servir le dossier :

```sh
python3 -m http.server 8000
```

puis ouvrir http://localhost:8000.
