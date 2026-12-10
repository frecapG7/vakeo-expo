import {
    isConsentActive,
    parseConsentRecord,
    type ConsentPayload,
    type ConsentRecord,
    type ConsentScope
} from "@/lib/consent";
import { LEGAL_VERSION, RESTRICTIONS_CONSENT_VERSION } from "@/lib/legal";
import { storage } from "@/storage";

/**
 * Persistance locale des consentements RGPD.
 *
 * Deux clés indépendantes (cf. amendement de #137) : accepter les CGU n'emporte
 * pas le consentement au partage des restrictions alimentaires, qui relèvent de
 * l'art. 9 et exigent un accord spécifique.
 *
 * MMKV est un MIROIR, pas la source de vérité : le siège (champ `consent` des
 * routes v3) fait foi. Ce cache synchrone évite de redemander l'accord au
 * lancement et de dépendre du réseau pour afficher la bonne carte, mais une
 * réinstallation l'efface — c'est la lecture du siège qui rattrape ce cas
 * (`isConsentGranted`, cf. settings). Corollaire : la valeur locale ne prouve
 * rien à elle seule, MMKV étant chiffré avec une clé en dur et modifiable hors
 * ligne.
 *
 * La clé est globale à l'appareil, pas au siège : l'accord est demandé une fois
 * par appareil et par version de texte, jamais par voyage. Les restrictions, elles,
 * restent par siège côté back.
 *
 * Lecture synchrone (MMKV l'est) : aucun état de chargement, donc aucun flash
 * d'écran au démarrage.
 */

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

/** Vrai si un consentement local existe ET porte sur la version courante du texte. */
export const hasValidConsent = (scope: ConsentScope): boolean =>
    isConsentActive(getConsent(scope), VERSIONS[scope]);

/**
 * Vrai si le siège porte déjà ce consentement, non révoqué, sur la version
 * courante. Même règle que la version locale, autre source : c'est ce qui évite
 * de redemander l'accord après une réinstallation, qui vide MMKV.
 */
export const isConsentGranted = (scope: ConsentScope, consent?: ConsentPayload | null): boolean =>
    isConsentActive(consent?.[scope], VERSIONS[scope]);

/**
 * Charge utile `consent` des routes v3, à envoyer dans l'écriture qui crée ou met
 * à jour le siège. `undefined` quand rien n'est accepté sur cet appareil : le back
 * distingue « jamais demandé » (champ absent) d'un refus, on ne lui envoie pas un
 * objet vide.
 */
export const getConsentPayload = (scope: ConsentScope): ConsentPayload | undefined => {
    const record = getConsent(scope);
    return record ? { [scope]: record } : undefined;
};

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
