/**
 * Socle API v3.
 *
 * Décision Q1 (docs/plan-migration-v3.md) : le préfixe `/v3` a d'abord été posé
 * **par appel**, la baseURL restant celle de v1 le temps que les deux cohabitent.
 * Phase 7 faite le 2026-12-10, à la bascule d'infra : le préfixe vit désormais
 * dans `EXPO_PUBLIC_API_URL` et `V3_PREFIX` ne porte plus rien. Phase 8 (2026-12-15) :
 * l'API a quitté le préfixe `/api` de l'apex pour `https://api.allinapp.fr/v3` — l'apex
 * repasse à la vitrine et portera le deep linking. `v3Path` reste le point unique où
 * les chemins d'endpoint sont déclarés — c'est ce qui permet de rebasculer sans
 * toucher 51 appels si le préfixe devait revenir côté code.
 *
 * Conséquence à ne pas perdre : une baseURL sans `/v3` envoie toutes les
 * requêtes sur `/trips/…` (ou `/api/trips/…` selon l'environnement) et le back
 * répond 404. Le préfixe n'est plus vérifiable dans le code, seulement dans la
 * variable EAS de l'environnement.
 *
 * Les encoded IDs (trips) viennent toujours de l'API — jamais construits ici.
 * Les sub-resources (stops, polls, goods, links, messages, events) gardent
 * leurs raw ObjectIds, qui ne changent pas.
 */

/** Vide depuis la Phase 7 : le préfixe est porté par la baseURL. */
export const V3_PREFIX = "";

/** Construit un chemin d'endpoint : `v3Path("/trips/:id")` → `/trips/:id`. */
export const v3Path = (path: string): string =>
  `${V3_PREFIX}${path.startsWith("/") ? path : `/${path}`}`;

/**
 * Header d'auth v3 : `x-user-token` (secret token du seat, par trip+user).
 * Remplace `x-user-id`. Optionnel sur les lectures publiques, obligatoire
 * sur les mutations (401 sans).
 */
export const xUserTokenHeaders = (token?: string): Record<string, string> =>
  token ? { "x-user-token": token } : {};
