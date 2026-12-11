# Mots arabes

Répertoire personnel de vocabulaire arabe, dans les deux sens : notez un mot
rencontré en lisant l'arabe, ou partez d'un mot français pour trouver son
équivalent arabe. Même application que
« Mots trouvés » et « Mots anglais », réglée sur l'arabe. Installable (PWA),
sans compte, sans serveur : les mots restent dans le navigateur de l'appareil.

**Dépôt GitHub et projet Vercel séparés des deux autres.** Les trois
applications portent les mêmes noms de fichiers ; sur une même adresse, elles
s'écraseraient.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `index.html` | la page unique de l'application |
| `styles.css` | l'apparence — « Le manuscrit » : papier et encre, rubrique carmin |
| `app.js` | le répertoire, les deux classements, les dictionnaires, la carte du jour |
| `sw.js` | le fonctionnement hors ligne et les mises à jour |
| `manifest.webmanifest` | le nom et les icônes de l'application installée |
| `icon-192.png`, `icon-512.png` | les icônes (ع ivoire sur carmin) |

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

## Les deux sens de recherche

Le champ « Le mot » accepte les deux écritures, et l'appli reconnaît laquelle
vous employez.

**Vous écrivez en français** (« lumière ») → l'appli lit la section
« Traductions » de l'article français et propose les mots arabes correspondants,
chacun avec le sens auquel il se rattache : نور (Rayonnement visible),
ضوء (Rayonnement visible), عبقري (Esprit brillant). Touchez celui que vous
voulez : il devient la vedette de la fiche, sa racine est proposée
automatiquement, le mot français s'inscrit dans la définition, et l'appli
enchaîne sur sa définition en arabe.

**Vous écrivez en arabe** (نور) → l'appli interroge en parallèle la section
« Arabe » du Wiktionnaire français, qui donne le sens en français, et le
Wiktionnaire arabe, qui le donne en arabe. Chaque proposition indique sa
provenance ; gardez l'une, l'autre, ou les deux.

Dans les deux cas, c'est le **mot arabe** qui reste la vedette de la fiche,
puisque c'est lui que vous apprenez — et c'est donc lui qui décide du
classement. Le français vit dans la définition, où la recherche le retrouve :
taper « lumière » dans la barre de recherche ramène la fiche de نور.

Le bouton **Écouter** fait lire le mot par la voix arabe du téléphone.

### D'où viennent les traductions

**Le Wiktionnaire français d'abord.** Quand l'article porte une traduction
arabe, c'est elle qui s'affiche, avec son sens.

**Mais il en a rarement** : ses contributeurs couvrent surtout les langues
européennes. « marcher » et « courir » n'ont aucune traduction arabe chez lui.

**Alors l'appli passe par l'anglais**, sans jamais vous le montrer. La section
française du Wiktionnaire anglais donne « marcher → to walk », et la page
« walk » donne les traductions arabes.

Trois règles rendent le résultat sûr :

- **Un seul mot-pivot**, le premier sens. Au-delà, le sens dérive : « marcher »
  menait à *march*, puis à *travel*, et l'appli proposait سَافَرَ « voyager ».
- **La nature du mot.** « marcher » est un verbe, donc seule la section *Verb*
  de « walk » est lue. Sans ce filtre, la page rend d'abord les noms — un
  trajet, une démarche — et jamais le verbe cherché.
- **Rien en anglais à l'écran.** Chaque proposition affiche son sens en
  français, redemandé au Wiktionnaire français pour ce mot arabe précis :
  مَشَى « marcher, aller à pied », تَمَشَّى « se promener ». Quand le sens
  manque, l'appli écrit « proposé pour traduire marcher — sens à vérifier »,
  en français.

**Quatre paliers de lecture.** Les pages du Wiktionnaire anglais ne suivent
pas toutes le même format. L'appli essaie du plus précis au plus large et
s'arrête dès qu'elle trouve : la section de la bonne nature et ses boîtes de
sens, puis cette section entière, puis toutes les boîtes de la page, puis la
page entière. Elle sait aussi lire une ligne « Arabic: » écrite sans modèle.

**Une trace en cas d'échec.** Quand rien ne sort, une petite ligne grise
indique ce qui a été tenté — le mot-pivot, la section atteinte. Elle ne sert
qu'au diagnostic : montrez-la, elle dit où ça coince.

**Le champ reste libre.** Si rien ne convient, écrivez le mot vous-même.

Tous les mots français n'ont pas de traduction arabe sur le Wiktionnaire. Quand
il n'y en a pas, l'appli le dit et propose le lien vers la page, et le champ
reste libre pour que vous écriviez le mot arabe vous-même.

## Toucher un mot en lisant

Dans l'écran **Traduire**, chaque mot arabe du texte est touchable. Un appui
ouvre une bulle en bas de l'écran : le mot en grand, sa racine probable, son
sens tiré du Wiktionnaire, un bouton pour l'écouter et un bouton **Ajouter au
répertoire** qui crée la fiche sur-le-champ. La lecture n'est pas quittée.

C'est le geste pour lequel l'appli existe : on bute sur un mot en lisant, et
c'est à cet instant qu'on veut le garder. Avant, il fallait le sélectionner, le
copier, fermer l'écran, ouvrir la fiche, coller, chercher — six gestes, et
l'envie passait.

### Ce que recouvre un appui

Le mot touchable va d'un espace à l'autre. L'écriture arabe est cursive, mais
certaines lettres — ا د ذ ر ز و — ne se lient pas à la suivante : un seul mot
peut donc sembler coupé en deux ou trois morceaux. Toucher l'un d'eux
sélectionne le mot entier, ce qui surprend mais est exact.

### Les particules collées

L'arabe soude au mot son article الـ, sa conjonction وـ, ses prépositions
بـ لـ كـ et ses pronoms compléments ـه ـها ـكم. Aucun dictionnaire ne range
معكم ni بالكتاب. Quand le mot entier ne donne rien, l'appli réessaie sans le
suffixe, puis sans le préfixe, puis sans les deux — quatre tentatives au plus,
et la bulle indique alors sous quelle forme elle a trouvé.

Quand même cela ne donne rien — les Wiktionnaires ignorent beaucoup de noms
verbaux des formes II à X — la bulle demande au traducteur ce que vaut le mot
seul, et l'affiche sous l'étiquette **traduction automatique**, en rouge, avec
l'avertissement qu'un mot traduit hors de sa phrase se trompe souvent. La fiche
enregistrée garde cette mention : on doit pouvoir distinguer plus tard ce qui
vient d'un dictionnaire de ce qui vient d'une machine.

Le suffixe est retiré avant le préfixe, parce qu'un mot peut commencer par ك
ou ب sans que ce soit une particule : كتابها n'est pas « ك + تابها ». En
cherchant كتاب d'abord, on tombe juste avant d'avoir l'occasion de se tromper.

La fiche ainsi créée porte la note « Relevé en lisant. » Un mot déjà présent
n'est pas ajouté deux fois : la bulle l'indique et montre la définition
enregistrée. Le texte français, lui, reste du texte ordinaire, qu'on
sélectionne et copie comme partout ailleurs.

## Conjuguer un verbe

Le bouton **Conjuguer**, dans la fiche, va chercher le tableau du verbe sur le
Wiktionnaire anglais, qui tient les meilleurs tableaux arabes. Il rapporte le
nom verbal, les participes actif et passif, puis l'accompli et l'inaccompli aux
dix personnes : *je, tu (m.), tu (f.), il, elle, nous, vous (m.), vous (f.),
ils, elles*, puis l'impératif à ses quatre formes : *toi (m.), toi (f.),
vous (m.), vous (f.)*. Le duel et les formes passives sont écartés.

L'arabe distingue le genre à la deuxième et à la troisième personne. Jusqu'à la
version 3.2 l'appli n'affichait que six lignes, en rangeant les masculins sous
des étiquettes neutres : *il / elle* montrait يَأْكُلُ, qui ne vaut que pour
*il* — « elle » se dit تَأْكُلُ. C'était faux pour la moitié des gens. Les
lignes féminines viennent de la seconde ligne du tableau du Wiktionnaire, celle
marquée **f**, et sont teintées de rose dans la fiche. Quand une page n'a pas
cette ligne, l'appli revient à six personnes et retire les mentions de genre
plutôt que d'inventer les formes manquantes.

Rien n'est fabriqué par l'appli : les verbes faibles comme مشى ou قال sont trop
irréguliers pour qu'on devine leurs formes sans se tromper, et une conjugaison
inventée serait pire qu'absente. Ce qui n'est pas trouvé n'est pas affiché, et
un lien mène toujours au tableau complet.

Partez de la **forme de citation**, l'accompli à la troisième personne —
مَشَى, pas يمشي : c'est sous cette forme que les dictionnaires rangent les verbes
arabes. Le bouton « Garder ces formes dans la définition » les recopie dans la
fiche.

## Photographier un mot ou un texte

L'appli n'a plus de scanner à elle : elle s'appuie sur celui de l'iPhone, qui
lit l'arabe bien mieux. Une page web ne peut pas appeler cette reconnaissance
elle-même — c'est une fonction native, réservée aux applications de l'App
Store. L'appli fait donc la seule chose qu'elle puisse faire : elle montre le
geste, et elle récupère le résultat.

Un bouton **Scanner une page du livre** (écran Traduire) et **Scanner un mot
sur une page** (fiche du mot) ouvrent le même écran d'aide : trois étapes
numérotées, puis un gros bouton **« J'ai copié — coller maintenant »**.

1. Ouvrir l'app Appareil photo et viser la page, sans déclencher.
2. Toucher le bouton de texte en bas à droite du cadre.
3. Choisir le passage, puis Copier.

Au retour dans l'appli, le bouton est là. Pour un paragraphe, la traduction
part toute seule ; pour un mot, l'appli nettoie la ponctuation et ne garde que
le mot. Ensuite, le bouton **Coller** suffit : l'écran d'aide ne sert qu'une
fois.

La version 3.0 a retiré le scanner embarqué, qui reposait sur Tesseract :
il lisait mal l'arabe, affichait les pages de travers, et obligeait à viser un
mot minuscule du bout du doigt. L'appli y a gagné un moteur de cinq mégaoctets
en moins à télécharger, et un écran de moins à comprendre.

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

## L'apparence

Depuis la version 1.3, l'appli est claire : papier chaud, encre brune, et un
carmin de rubrication pour les lettres de section — la couleur que les
manuscrits réservent aux en-têtes. La calligraphie passe au premier plan : le
mot arabe est deux fois plus grand que la définition, la racine se tient en
marge sous elle, et trois points à droite disent le niveau sans un mot :
nouveau, reconnu, acquis.

Les trois icônes : jaune « m » pour le français, cyan « w » pour l'anglais,
vert « ع » pour l'arabe.

## Version

Le numéro s'affiche dans le menu « ⋯ ». Il vit dans `APP_VERSION` (`app.js`) et
dans le nom du cache (`sw.js`) ; les deux sont incrémentés à chaque correction.
L'appli vérifie d'elle-même s'il existe une version plus récente et se recharge.

## Sauvegarde

Menu « ⋯ » : export et import en `.json`. Le répertoire arabe est indépendant
des deux autres, ils ne se mélangent pas.
