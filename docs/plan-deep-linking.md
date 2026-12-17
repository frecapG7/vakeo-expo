# Plan — Deep linking https (Universal Links / App Links)

Objectif : les liens de partage sont des `https://<domaine>/token/<jwt>`.
Tapés depuis n'importe où (WhatsApp, SMS, mail, QR), ils ouvrent l'app si elle est
installée, sinon une page web de fallback qui propose l'App Store / le Play Store.

Contraintes posées :
- Le package name ne change pas (`com.frecapg7.olyne` prod / `com.frecapg7.vakeoexpo`
  dev) — l'historique prime sur la cohérence du nom.
- Le scheme custom (`olyne://` prod, `vakeoexpo://` dev) reste lisible par l'app,
  mais il **n'est plus le lien distribué** : trop de surfaces ne linkifient pas les
  schemes custom, et sans app installée c'est un cul-de-sac.
- À faire valider avec le back en même temps que la fix encodedId (même spec share).

---

## 0. État au 2026-12-16 (issue #144)

Front livré, back/infra en attente. Rien n'est vérifiable sur device tant que
ces trois points ne sont pas en place sur `allinapp.fr` : les deux fichiers
well-known et la page de repli `/token/:value` (§1). Ce qui est fait côté app :

- `app.config.js` : `ios.associatedDomains`, `android.intentFilters`
  (`autoVerify`), `extra.linkUrl`. → **prebuild + rebuild du dev client**.
- `app/[id]/share.tsx` : lien https distribué (QR + presse-papier + WhatsApp),
  Messenger remplacé par le share sheet natif.
- `app/join.tsx` : placeholder https, pattern sans scheme nommé.
- Réception : rien à coder (expo-router matche `/token/[token]` quel que soit
  l'hôte). **Une seule correction nécessaire au cold start** : les deux CTA
  « Retour à l'accueil » de `app/token/[token].tsx` passaient par
  `router.dismissAll()` (= `POP_TO_TOP`), no-op quand la pile ne contient que cet
  écran — donc un lien expiré ouvert app fermée laissait un bouton mort.
  Remplacés par `router.dismissTo("/")`. À valider sur device (lien tapé app
  fermée → resolve → seat picker, et 404 → accueil).

À fournir par le back/infra : TEAMID Apple, URL App Store (`ascAppId`
6788799778) et Play Store, empreintes des clés (Play App Signing + keystore
dev). Détail et pièges : §1 et « Pièges connus ».

---

## 1. Back / infra — le gros du travail

### 1.1 Domaine

- **Décidé (issue #144) : l'apex `allinapp.fr`** — c'est lui qui porte la
  vitrine, et il doit servir du HTTPS valide, sans redirect 301 sur les fichiers
  well-known. L'API est sur `api.allinapp.fr` depuis la Phase 8, l'apex reste
  libre pour `/token` et `/.well-known`.
- Le domaine du lien et le domaine qui sert les fichiers de vérification doivent
  être **exactement les mêmes** (sous-domaine compris). Côté app, l'hôte est
  unique : `LINK_HOST` dans `app.config.js` (entitlements iOS + intent filter
  Android + `extra.linkUrl`).

### 1.2 Page de fallback `GET /token/:value` (web)

Page minimale servie quand l'app n'est pas installée :

- Ne pas résoudre le token côté serveur pour l'affichage — le JWT est une
  credential bearer ; afficher au maximum le nom du voyage, pas plus
  (le resolve complet reste dans l'app).
- Détection plateforme via User-Agent :
  - iOS : bouton « Ouvrir dans l'app » → `olyne://token/<jwt>` (tentative
    d'ouverture, fallback store après ~1 s) + lien App Store direct.
  - Android : bouton « Ouvrir dans l'app » → intent `olyne://token/<jwt>` ou
    lien https (l'App Link intercepte avant la page) + lien Play Store.
  - Desktop : liens store uniquement.
- URLs store à fournir : App Store (id Apple) + Play Store (`com.frecapg7.olyne`).

### 1.3 Android App Links — `/.well-known/assetlinks.json`

Servi en `application/json`, HTTPS, aucun redirect, sur le même domaine :

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.frecapg7.olyne",
    "sha256_cert_fingerprints": ["<SHA-256 de la clé de signature>"]
  }
}]
```

- Avec Play App Signing : c'est l'empreinte de la **clé de signature d'app**
  (Play Console → Setup → App signing), pas celle de l'upload key.
- Dev client : ajouter une deuxième entrée avec le package dev
  (`com.frecapg7.vakeoexpo`) et l'empreinte du keystore de debug/EAS.
- Vérification : https://developers.google.com/digital-asset-links/resources/generator-generator

### 1.4 iOS Universal Links — `/.well-known/apple-app-site-association`

Servi en `application/json` (chemin **sans** extension `.json`), HTTPS, aucun redirect :

```json
{
  "applinks": {
    "apps": [],
    "details": [{
      "appID": "<TEAMID>.com.frecapg7.olyne",
      "components": [{ "/": "/token/*" }]
    }]
  }
}
```

- `<TEAMID>` : identifiant d'équipe Apple Developer (celui de Sentry/certificats).
- iOS ne télécharge l'AASA qu'à l'install/update de l'app : après chaque modif du
  fichier, re-tester sur un vrai device (relink suffit parfois, pas toujours).

---

## 2. Front — config Expo

- `app.config.js` : `ios.associatedDomains: ["applinks:<domaine>"]`
  (entitlement natif → **rebuild du dev client obligatoire**), plus
  `android.intentFilters` (voir ci-dessous) et `extra.linkUrl`.
- Android : **si, il y a quelque chose à déclarer.** L'`assetlinks.json` ne fait
  que prouver le package + l'empreinte ; c'est l'intent filter qui déclare
  l'hôte et `autoVerify`. Sans lui, le fichier well-known n'est jamais consulté et
  le lien s'ouvre dans le navigateur à chaque fois :

  ```js
  android: {
    intentFilters: [{
      action: 'VIEW',
      autoVerify: true,
      data: [{ scheme: 'https', host: '<domaine>', pathPrefix: '/token/' }],
      category: ['BROWSABLE', 'DEFAULT'],
    }],
  }
  ```

  Hôte et préfixe doivent correspondre **exactement** au lien distribué.
- Récupérer l'empreinte du keystore : `eas credentials` (si keystore EAS)
  ou `keytool -list -v -keystore <keystore>` en local.

## 3. Front — share page (`app/[id]/share.tsx`)

- Construire et distribuer le lien https : `https://<domaine>/token/<jwt>`
  (QR, bouton copier, WhatsApp `wa.me/?text=<lien>` — enfin cliquable).
- Le bouton Messenger actuel (`m.me/?link=…`) ne partage rien (param ignoré) :
  remplacé par le share sheet natif (`Share.share`).
- Le scheme en dur (`vakeoexpo://` alors que le scheme prod est `olyne://`) a
  **disparu** : plus un seul literal de scheme côté app, le lien distribué est
  toujours https. Le scheme reste toléré à la réception (liens déjà envoyés).

**Implémenté le 2026-12-16** : source unique `lib/share-links.ts` —
`SHARE_BASE_URL` (lue depuis `extra.linkUrl` dans `app.config.js`, repli prod et
log d'erreur en dev, même pattern que `lib/legal.ts`), `buildShareLink(value)`,
et `SHARE_LINK_PATTERN` (https, ou scheme custom quelconque pour les liens
legacy — aucun scheme nommé, c'est la résolution du token qui valide). Le champ
de `app/join.tsx` en dérive son placeholder et son pattern.

## 4. Front — réception

- Expo-router matche `https://<domaine>/token/x` sur `/token/[token]`
  automatiquement (matching sur le pathname, le host est ignoré) — la page token
  n'a rien à changer.
- Le pattern du champ join (`app/join.tsx`) accepte déjà les liens https
  (`https?://[^/\s]+/token/…`) : le coller-coller d'un lien https fonctionne.
- Vérifier le cold start : lien tapé app fermée → resolve → seat picker, sans
  passage par la home.

## 5. Validation device

- Android : `adb shell am start -a android.intent.action.VIEW -d "https://<domaine>/token/<jwt>"`
  → ouvre l'app ; app désinstallée → page fallback → Play Store.
- iOS : taper le lien dans Notes/Mail → ouvre l'app ; long-press → « Ouvrir dans
  <app> » ; Safari : coller dans la barre d'adresse n'ouvre pas l'app (comportement
  Apple attendu), c'est le bouton fallback qui prend le relais.
- QR : scanner avec l'appareil photo → lien https → app ou fallback.
- Valider l'AASA : https://branch.io/resources/aasa-validator/ ou équivalent.

---

## Répartition

| Acteur | Charge | Étape |
|---|---|---|
| Back/infra | le gros | domaine, page fallback, 2 fichiers well-known |
| Front | ~½ journée | associatedDomains + rebuild, share page sur lien https, fin du scheme en dur |
| Test | ½ journée | 2 plateformes x (installé / non installé / QR / cold start) |

## Pièges connus

- Redirect 301 sur un well-known = vérification silencieusement en échec.
- Play App Signing : mauvaise empreinte = App Link jamais vérifié (le lien
  s'ouvre dans le navigateur à chaque fois).
- iOS met l'AASA en cache longtemps : tester sur device, pas seulement en simulateur.
- Le lien https vit plus longtemps que le JWT (`exp`) : la page fallback doit
  gérer le token expiré (l'app affiche déjà son état « lien invalide ou expiré »
  via le 404 du resolve).
