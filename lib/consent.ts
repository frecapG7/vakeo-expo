/**
 * Enregistrement d'un consentement (RGPD) — types et règles pures, sans stockage.
 *
 * Volontairement isolé de MMKV et de `lib/legal` pour rester testable sans mock
 * natif. Un enregistrement illisible est traité comme **absent**, jamais comme
 * valide : on préfère redemander une acceptation que d'en valider une qu'on ne
 * sait pas lire.
 *
 * `ConsentPayload` est aussi la forme des routes v3 : le back renvoie ce qu'il a
 * enregistré et accepte qu'on le lui renvoie tel quel (rejouer une version déjà
 * acceptée ne déplace pas `acceptedAt`), donc lecture et écriture partagent le
 * même type.
 */

export type ConsentScope = "cgu" | "restrictions";

export interface ConsentRecord {
    /** Version du texte accepté (cf. `LEGAL_VERSION` / `RESTRICTIONS_CONSENT_VERSION`). */
    version: string,
    /** Date d'acceptation, ISO 8601. */
    acceptedAt: string
}

/**
 * Un consentement tel qu'enregistré sur un siège : la version acceptée, quand, et
 * la date de retrait si l'accord a été retiré (art. 7(3)). Absence de record et
 * record révoqué sont deux états distincts — le premier veut dire « jamais
 * demandé ».
 */
export interface ConsentPayloadEntry {
    version: string,
    acceptedAt?: string,
    revokedAt?: string | null
}

/** Corps `consent` des routes v3 — une entrée par scope, absente quand rien n'est enregistré. */
export type ConsentPayload = Partial<Record<ConsentScope, ConsentPayloadEntry>>;

export const parseConsentRecord = (raw: string | null | undefined): ConsentRecord | null => {
    if (!raw)
        return null;

    try {
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object")
            return null;

        const { version, acceptedAt } = parsed as Partial<ConsentRecord>;
        if (typeof version !== "string" || typeof acceptedAt !== "string")
            return null;

        return { version, acceptedAt };
    } catch {
        return null;
    }
};

/**
 * Vrai si un consentement existe, n'a pas été retiré, et porte sur la version
 * courante du texte. La même règle juge les deux sources : l'enregistrement local
 * (MMKV) et celui du siège (réponse API).
 */
export const isConsentActive = (entry: ConsentPayloadEntry | null | undefined, currentVersion: string): boolean =>
    !!entry && !entry.revokedAt && entry.version === currentVersion;
