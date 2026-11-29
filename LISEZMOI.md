# Parallaxe

Revue d'Aleksa Radicevic. Idées, puissances et façons de vivre.

- **Écrire et publier** : aller sur `/admin` du site, « Se connecter avec un jeton d'accès » et coller un jeton GitHub (accès Contents et Pull requests en lecture/écriture sur ce dépôt).
- **Les textes** sont dans `contenu/textes/` (un fichier par texte), les dossiers dans `contenu/dossiers/`, les réglages de l'accueil dans `contenu/reglages.json`.
- **Le design** est dans `modele.html`. `construire.js` y verse le contenu et produit le site dans `_site/` (Netlify le lance à chaque publication).
- **En local** : `node construire.js`, puis ouvrir `_site/` avec un petit serveur (par exemple `python3 -m http.server -d _site`).

Aucune dépendance à installer : Node suffit.
