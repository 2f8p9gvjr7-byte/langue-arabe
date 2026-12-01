# Mots arabes

Répertoire personnel des mots arabes rencontrés en lisant. Même application que
« Mots trouvés » et « Mots anglais », réglée sur l'arabe. Installable (PWA),
sans compte, sans serveur : les mots restent dans le navigateur de l'appareil.

**Dépôt GitHub et projet Vercel séparés des deux autres.** Les trois
applications portent les mêmes noms de fichiers ; sur une même adresse, elles
s'écraseraient.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | la page unique de l'application |
| `styles.css` | l'apparence (accent vert, typographie Amiri pour l'arabe) |
| `app.js` | le répertoire, les deux classements, les dictionnaires, la carte du jour |
| `sw.js` | le fonctionnement hors ligne et les mises à jour |
| `manifest.webmanifest` | le nom et les icônes de l'application installée |
| `icon-192.png`, `icon-512.png` | les icônes (ع vert) |

## Les deux classements

Le bouton en haut, à côté du compteur, bascule entre deux vues :

- **Par ordre** — l'alphabet arabe, ا ب ت ث… كِتاب se range à ك, مَدرَسة à م.
  Les variantes d'une lettre se rejoignent : أ إ آ ٱ à ا, ة à ه, ى à ي.
- **Par racine** — comme un dictionnaire arabe classique. كِتاب, مَكتَبة et
  كاتِب se retrouvent sous كتب. Les mots sans racine saisie sont groupés à la fin.

La vue choisie est mémorisée.

## Les voyelles brèves

Elles sont conservées telles que vous les saisissez : كِتاب s'affiche vocalisé.
Elles ne servent jamais à comparer ni à classer, donc كِتاب se range exactement
où se rangerait كتاب, et chercher « كتاب » retrouve les deux.

## La racine

Le champ « Racine » est libre, et le bouton **Deviner** propose les consonnes
radicales : il retire les préfixes et suffixes courants (ال، است، م، ة، ات…)
puis les lettres faibles surnuméraires. C'est une proposition à corriger, pas
une analyse morphologique : votre œil tranche. Testé sur quelques mots —
مَكتَبة → كتب, مَدرَسة → درس, استقبال → قبل, مُعلِّم → علم.

## Les définitions

Chaque recherche interroge en parallèle :

- la section « Arabe » du **Wiktionnaire français**, qui donne le sens en français ;
- le **Wiktionnaire arabe** (`ar.wiktionary.org`), qui le donne en arabe.

Chaque proposition indique sa provenance ; gardez l'une, l'autre, ou les deux.
La recherche se fait sur le mot dévocalisé, parce que c'est ainsi que les
articles sont indexés. Le bouton **Écouter** fait lire le mot par la voix arabe
du téléphone.

## Le scan : lisez ceci

La reconnaissance de l'arabe imprimé est nettement plus difficile que celle du
latin — lettres liées, formes différentes selon la position dans le mot,
voyelles facultatives. Le moteur embarqué (Tesseract, modèle `ara`) donne des
résultats médiocres sur une page de livre.

**Sur iPhone, préférez « Scanner le texte » d'Apple** : appuyez longuement dans
le champ « Le mot », choisissez « Scanner le texte », visez le mot. La
reconnaissance d'Apple lit l'arabe bien mieux. Le bouton « Scanner » de
l'application reste là en secours, et le mot reconnu est toujours modifiable.

## La carte du jour

À l'ouverture, un mot s'affiche seul, sans sa définition, avec la note du livre
s'il y en a une. Vous cherchez de mémoire, vous touchez « Voir la définition »,
puis vous répondez. Une pastille dans la liste montre le statut : nouveau
(creuse), reconnu (à moitié pleine), acquis (pleine).

- **Je le savais** : le mot monte d'un cran et s'éloigne — 7 jours à reconnu,
  30 jours à acquis.
- **Pas encore** : il revient demain, **à son niveau**. Rien ne redescend jamais.
- **Plus tard** : la carte disparaît sans rien enregistrer.

Une carte par jour, jamais plus. Aucun score, aucune moyenne, aucun jour manqué
signalé.

## Mettre en ligne

Nouveau dépôt GitHub, tous les fichiers à la racine, puis sur Vercel :
*Add New → Project*, importez le dépôt, ne remplissez aucun champ, Deploy.
Ouvrez l'adresse sur le téléphone et ajoutez-la à l'écran d'accueil.

Les trois icônes : jaune « m » pour le français, cyan « w » pour l'anglais,
vert « ع » pour l'arabe.

## Version

Le numéro s'affiche dans le menu « ⋯ ». Il vit dans `APP_VERSION` (`app.js`) et
dans le nom du cache (`sw.js`) ; les deux sont incrémentés à chaque correction.
L'appli vérifie d'elle-même s'il existe une version plus récente et se recharge.

## Sauvegarde

Menu « ⋯ » : export et import en `.json`. Le répertoire arabe est indépendant
des deux autres, ils ne se mélangent pas.
