/**
 * Enregistrement local d'un consentement (RGPD) — parsing pur, sans stockage.
 *
 * Volontairement isolé de MMKV et de `lib/legal` pour rester testable sans mock
 * natif. Un enregistrement illisible est traité comme **absent**, jamais comme
 * valide : on préfère redemander une acceptation que d'en valider une qu'on ne
 * sait pas lire.
 */

export interface ConsentRecord {
    /** Version du texte accepté (cf. `LEGAL_VERSION` / `RESTRICTIONS_CONSENT_VERSION`). */
    version: string,
    /** Date d'acceptation, ISO 8601. */
    acceptedAt: string
}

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
