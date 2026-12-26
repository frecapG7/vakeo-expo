import Constants from "expo-constants";

/**
 * Source unique des liens de partage (deep linking https).
 *
 * Le lien distribué est `https://<hôte>/token/<jwt>` : les messageries le
 * linkifient, et sans app installée il tombe sur la page de repli qui propose
 * les stores. Le scheme custom (`olyne://` prod / `vakeoexpo://` dev) n'est plus
 * distribué — l'app continue de le lire, mais il n'apparaît plus dans le QR ni
 * dans le presse-papier.
 *
 * L'hôte doit être **exactement** celui qui sert `/.well-known/apple-app-site-association`
 * et `/.well-known/assetlinks.json` : c'est ce qui fait la vérification côté OS.
 * Il vient de `extra.linkUrl` (`app.config.js`), **pas** de
 * `process.env.APP_ENVIRONMENT` — cette variable n'existe qu'au build, elle vaut
 * `undefined` dans le bundle à l'exécution (seul `EXPO_PUBLIC_*` est inliné).
 * Même pattern que `lib/legal.ts`, pour la même raison.
 */

const FALLBACK_BASE_URL = "https://allinapp.fr";

const configured = (Constants.expoConfig?.extra as { linkUrl?: string } | undefined)?.linkUrl;

if (!configured)
    console.error("lib/share-links: extra.linkUrl missing from app.config.js — falling back to production URL");

/** Base des liens de partage, sans slash final. */
export const SHARE_BASE_URL = (configured ?? FALLBACK_BASE_URL).replace(/\/$/, "");

/**
 * Lien de partage universel pour une valeur de token.
 *
 * `encodeURIComponent` : la valeur est un JWT (trois segments), elle finit dans
 * un path et dans un QR code — on ne laisse passer que des caractères d'URL.
 */
export const buildShareLink = (value: string): string =>
    `${SHARE_BASE_URL}/token/${encodeURIComponent(value)}`;

/**
 * Un lien de partage, https ou scheme custom.
 *
 * Le scheme reste toléré : les liens `olyne://token/…` déjà distribués
 * circulent encore, et le champ de join doit les accepter. Aucun scheme n'est
 * nommé ici — c'est la résolution du token qui valide, pas le préfixe.
 */
export const SHARE_LINK_PATTERN = /^(?:https?:\/\/[^/\s]+\/token|[a-z][a-z0-9+.-]*:\/\/token)\/[A-Za-z0-9_.-]+\/?$/i;
