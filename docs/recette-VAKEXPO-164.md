# Recette mobile — VAKEXPO-164

Issue : https://github.com/frecapG7/vakeo-expo/issues/164
Branche : `feat/VAKEXPO-164`
Base de code à tester : `b7439e8`

Commits inclus :

- `375e82e` — header des écrans settings ;
- `8e3d339` — messages d’erreur des formulaires de création ;
- `aad3a3c` — cible tactile des boutons icône ;
- `b7439e8` — dark mode sur les tokens.

Les contrôles automatisés sont déjà passés sur cette base : TypeScript, lint complet, 5 suites Jest / 52 tests et `git diff --check`. La présente recette couvre les validations visuelles et device encore requises.

## 1. Identification de la campagne

- Testeur : ____________________
- Date : ____________________
- Build / numéro de version : ____________________
- Appareil : ____________________
- OS et version : ____________________
- Environnement API : ____________________
- Thème système initial : [ ] clair [ ] sombre

**Utiliser un dev client connecté à un environnement de test.** Les voyages, profils et liens utilisés doivent être jetables. Ne pas exécuter les scénarios de création ou de join sur des données de production.

Statuts utilisables : **PASS**, **FAIL**, **BLOQUÉ**, **N/A** (avec justification).

## 2. Préparation

1. Installer le dev client correspondant à `b7439e8` ou à un commit contenant les quatre commits ci-dessus.
2. Préparer :
   - un compte de test ;
   - un voyage de test avec un profil résolu ;
   - un voyage public jetable avec un lien de join valide ;
   - si possible, un second appareil ou la build précédente pour comparer les boutons.
3. Pour mesurer les cibles tactiles, ouvrir le menu dev Expo puis **Show Element Inspector**, ou utiliser React Native DevTools.
4. Lors des mesures, sélectionner le **`Pressable` parent du bouton**, pas le `<IconSymbol>` enfant. Pour un bouton flèche + chip, mesurer le bouton externe.
5. Une cible est conforme si sa largeur **et** sa hauteur sont au moins égales à **44 unités React Native** (points iOS / dp Android).

## 3. Header des écrans settings

L’inset automatique concerne principalement iOS. Le scénario iOS est donc requis pour valider ce lot ; Android sert à vérifier l’absence de régression.

| ID | Actions | Résultat attendu | Statut / commentaire |
|---|---|---|---|
| H01 | Ouvrir un voyage, puis son profil via l’avatar. Observer le haut de « Mon profil », scroller en bas puis revenir en haut. | Le titre et le retour restent visibles. La carte profil commence sous le header, sans chevauchement ni espace vide excessif. Le scroll reste fluide. | ________ |
| H02 | Depuis le profil, toucher « Modifier nom ». Observer le champ, puis ouvrir/fermer le clavier. | Le champ est sous le header « Modifier nom », reste lisible avec le clavier et n’est pas masqué au retour du scroll. | ________ |
| H03 | Depuis le profil, toucher « Modifier avatar ». Scroller tout le catalogue. | Le héros et les catégories commencent sous le header. La barre « Enregistrer mon avatar » reste accessible en bas. | ________ |
| H04 | Recharger le profil avec un réseau lent ou un chargement simulé. | Le skeleton respecte aussi le header : aucune carte de chargement ne passe dessous. Si le chargement ne peut pas être simulé, marquer BLOQUÉ plutôt que PASS. | ________ |
| H05 | Utiliser le retour des trois écrans, en clair et en sombre. | Le retour fonctionne, sans double navigation ni saut visuel du contenu. | ________ |

## 4. Messages d’erreur des formulaires

### 4.1 Création d’un voyage

| ID | Actions | Résultat attendu | Statut / commentaire |
|---|---|---|---|
| F01 | Ouvrir « Nouveau voyage ». Laisser le nom vide et toucher « Continuer ». | « Le nom de l'escapade est requis. » apparaît sous le champ en rouge. Le focus/secousse est conservé et l’écran ne change pas. | ________ |
| F02 | Saisir 51 caractères dans le nom, puis toucher « Continuer ». | « Le nom de l'escapade ne doit pas dépasser 50 caractères. » apparaît sous le champ. Aucune navigation. Avec exactement 50 caractères, cette erreur ne doit pas apparaître. | ________ |
| F03 | Saisir un nom valide et 501 caractères dans la description, puis toucher « Continuer ». | « La description ne doit pas dépasser 500 caractères. » apparaît sous la zone de texte. Le compteur reste cohérent et rouge en dépassement. Aucune navigation. | ________ |
| F04 | Corriger la description à exactement 500 caractères. | Le compteur affiche 0 et l’erreur disparaît après validation/correction. | ________ |
| F05 | Arriver à l’étape invités avec le participant supplémentaire vide, puis toucher « Créer le voyage ». | « Le nom du participant est requis. » apparaît sous le bon champ. Aucun voyage n’est créé et aucune navigation n’a lieu. | ________ |
| F06 | Saisir 26 caractères pour ce participant, puis toucher « Créer le voyage ». | « Le nom du participant ne doit pas dépasser 25 caractères. » apparaît sous le champ. Aucun voyage n’est créé. Avec 25 caractères, cette erreur ne doit pas apparaître. | ________ |

### 4.2 Join par lien token

| ID | Actions | Résultat attendu | Statut / commentaire |
|---|---|---|---|
| F07 | Ouvrir un lien public valide, choisir « Nouveau profil », laisser le nom vide puis toucher « Créer mon profil ». Recommencer avec uniquement des espaces. | Le CTA est cliquable. « Le nom est requis. » apparaît sous le champ dans les deux cas. Aucun join, stockage ou changement d’écran ne se produit. | ________ |
| F08 | Sur le même lien, saisir un nom valide et confirmer. | Le join aboutit et le voyage s’ouvre avec le nouveau profil. Le nom enregistré est trimé. | ________ |
| F09 | Sélectionner un siège existant plutôt que « Nouveau profil », puis confirmer. | Aucun message lié au nom n’apparaît et le parcours existant reste fonctionnel. | ________ |

### 4.3 Compatibilité de `FormTextArea`

| ID | Actions | Résultat attendu | Statut / commentaire |
|---|---|---|---|
| F10 | Ouvrir la création d’une activité, étape Informations. Saisir 10 caractères dans « Description ». | L’ancienne règle numérique `maxLength: 500` fonctionne toujours : le compteur affiche 490, sans `NaN`, crash ou message parasite. | ________ |
| F11 | Si VoiceOver/TalkBack est disponible, déclencher F01 puis F07. | Le message d’erreur est annoncé comme une alerte et reste lisible avec le lecteur d’écran. | ________ |

## 5. Boutons et cibles tactiles

| ID | Actions | Résultat attendu | Statut / commentaire |
|---|---|---|---|
| B01 | Mesurer le retour de « Mon profil », la croix de « Nouveau voyage » et la croix de création d’activité. | Chaque `Pressable` mesure au moins 44 × 44. Le toucher fonctionne sur toute la cible, pas seulement sur le glyphe. | ________ |
| B02 | Dans « Nouveau voyage », mesurer la flèche + « 1 sur 2 », puis « 2 sur 2 ». | Le bouton externe fait au moins 44 px de haut et de large. La flèche et la chip déclenchent la même navigation. | ________ |
| B03 | Dans la création d’activité, mesurer la flèche + chip aux étapes 1, 2 et 3. | Les trois boutons externes sont au moins 44 × 44 et leurs navigations restent correctes. | ________ |
| B04 | Mesurer un échantillon des autres boutons icône : header goods/links, actions de location et boutons des formulaires/stops. | Toutes les cibles mesurées sont au moins 44 × 44. Aucun chevauchement ou découpage dans les rangées denses. Tout échec est bloquant pour le critère « partout ». | ________ |
| B05 | Observer « Modifier nom » et « Modifier avatar », puis des boutons avec titre medium/small et un état loading. | Pas de double padding, décalage du libellé ou saut de layout entre repos et loading. | ________ |
| B06 | Observer les CTA personnalisés de l’accueil vide, les lignes de partage et les cartes Ouvert/Fermé du formulaire participants. | Ces boutons à `children` n’ont pas reçu de padding medium par défaut ; leur rendu est identique à la build précédente. | ________ |
| B07 | Provoquer l’erreur de chargement de l’accueil et inspecter « Réessayer », ou comparer avec la build précédente. | Le CTA conserve ses paddings initiaux de 40 px horizontaux et 20 px verticaux par côté ; il n’a pas rétréci. | ________ |

## 6. Dark mode et retour au thème clair

Référencement visuel : fond sombre `ink` **#101736**, surfaces `night` **#16265C**, fond clair `mist` **#F6F8FD**. Les anciennes surfaces **#222121** et **#1a1a1a** ne doivent plus apparaître sur les écrans principaux.

| ID | Actions | Résultat attendu | Statut / commentaire |
|---|---|---|---|
| D01 | Basculer le système en sombre, puis ouvrir/recharger l’accueil. | Le thème sombre est réellement appliqué dès le chargement. Fond encre nuit, surfaces nuit, textes et icônes lisibles ; aucun ancien fond gris. | ________ |
| D02 | Parcourir le dashboard, planning/calendrier et conversations en sombre. | Headers, tabs, fonds et cartes suivent le thème sans zone claire résiduelle ni contenu invisible. | ________ |
| D03 | Parcourir profil, modification nom/avatar et les deux étapes de création en sombre. | Les champs, cartes, messages `danger`, headers et CTA restent contrastés et utilisables. | ________ |
| D04 | Ouvrir le join token, une modale et un bottom sheet en sombre. | Le thème de navigation et les surfaces suivent le scheme ; aucun flash clair à l’ouverture. | ________ |
| D05 | Revenir au thème clair et recharger les mêmes écrans. | Retour immédiat au thème clair, fonds mist/blancs inchangés, aucun résidu du thème sombre. | ________ |

## 7. Limites connues / hors scope

- Les anciens appels `required: true` hors flow voyage/token ne sont pas migrés : ils peuvent encore ne montrer que shake/focus. Ne pas les compter comme échec de cette recette ; leur migration reste opportuniste.
- La correction des valeurs `#rgb(...)` / `#rgba(...)` et la migration complète de la palette restent suivies dans #155.
- Le header de `app/[id]/share.tsx` n’a pas été modifié dans le lot settings.
- La validation visuelle ne doit pas être déduite des tests Jest : ceux-ci ne couvrent pas les composants UI modifiés.

## 8. Anomalies et verdict

| ID du test | Sévérité | Description / étapes de reproduction | Capture ou commentaire |
|---|---|---|---|
| ________ | ________ | ________ | ________ |
| ________ | ________ | ________ | ________ |

- Tests PASS : ______ / ______
- Tests FAIL : ______
- Tests BLOQUÉ : ______
- Tests N/A justifiés : ______

Verdict : [ ] **ACCEPTÉ** [ ] **REFUSÉ** [ ] **À REPRENDRE APRÈS CORRECTION**

Commentaire final :
____________________________________________________________________

Testeur / date : ____________________
