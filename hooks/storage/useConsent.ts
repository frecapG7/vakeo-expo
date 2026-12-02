import { parseConsentRecord, type ConsentRecord } from "@/lib/consent";
import { LEGAL_VERSION, RESTRICTIONS_CONSENT_VERSION } from "@/lib/legal";
import { storage } from "@/storage";

/**
 * Persistance locale des consentements RGPD.
 *
 * Deux clés indépendantes (cf. amendement de #137) : accepter les CGU n'emporte
 * pas le consentement au partage des restrictions alimentaires, qui relèvent de
 * l'art. 9 et exigent un accord spécifique.
 *
 * Limite assumée : ceci est une DÉCLARATION, pas une preuve opposable. MMKV est
 * chiffré avec une clé en dur (`storage/index.tsx`), la valeur est modifiable
 * hors ligne et une réinstallation l'efface. Le champ côté back reste
 * indispensable — cette couche ne fait que rendre le consentement visible,
 * révocable et versionné en attendant.
 *
 * Lecture synchrone (MMKV l'est) : aucun état de chargement, donc aucun flash
 * d'écran au démarrage.
 */

export type ConsentScope = "cgu" | "restrictions";

const KEYS: Record<ConsentScope, string> = {
    cgu: "consent.cgu",
    restrictions: "consent.restrictions",
};

const VERSIONS: Record<ConsentScope, string> = {
    cgu: LEGAL_VERSION,
    restrictions: RESTRICTIONS_CONSENT_VERSION,
};

export const getConsent = (scope: ConsentScope): ConsentRecord | null => {
    const raw = storage.getString(KEYS[scope]);
    const record = parseConsentRecord(raw);

    // Une valeur présente mais illisible doit être visible en dev : sinon un
    // enregistrement corrompu se traduirait par un silence et une re-demande.
    if (raw && !record)
        console.error(`Consentement ${scope} : enregistrement illisible, traité comme absent`);

    return record;
};

/** Vrai si un consentement existe ET porte sur la version courante du texte. */
export const hasValidConsent = (scope: ConsentScope): boolean =>
    getConsent(scope)?.version === VERSIONS[scope];

export const grantConsent = (scope: ConsentScope): ConsentRecord => {
    const record: ConsentRecord = {
        version: VERSIONS[scope],
        acceptedAt: new Date().toISOString()
    };
    storage.set(KEYS[scope], JSON.stringify(record));
    return record;
};

/** Retrait du consentement (art. 7(3)) : l'enregistrement est supprimé. */
export const revokeConsent = (scope: ConsentScope): void => {
    storage.delete(KEYS[scope]);
};
