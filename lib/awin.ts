/**
 * Affiliation Awin (issue #133).
 *
 * Principe : seule l'URL canonique de l'annonceur est stockée et affichée, le
 * lien tracké est construit au moment de l'ouverture. Un lien d'affiliation
 * stocké casserait `/link-preview` (le scraper OG ne lit pas les métadonnées
 * derrière `cread.php`) et diffuserait le publisher ID à tous les participants
 * via la copie.
 *
 * Le rattachement se fait par **domaine**, jamais par `Link.type` : la majorité
 * des liens sont créés depuis `LinkForm` sans `type`, et les programmes sont
 * signés par marchand, pas par catégorie.
 */

/**
 * Paramètre `awinaffid` — identifiant éditeur de l'app.
 * `EXPO_PUBLIC_*` est inliné au build : changer la valeur demande un rebuild,
 * mais aucun changement de code ni migration de données.
 */
const AWIN_PUBLISHER_ID = process.env.EXPO_PUBLIC_AWIN_PUBLISHER_ID;

const AWIN_TRACKING_BASE = "https://www.awin1.com/cread.php";

/**
 * Surface d'ouverture, utilisée comme `clickref` (sous-ID de reporting Awin).
 * Chaque surface est un point d'ouverture distinct de l'app : c'est ce qui
 * permet de savoir laquelle convertit, sans exporter d'identifiant de voyage.
 */
export type AffiliateSurface = "dashboard" | "links" | "accommodation" | "poll";

export interface AffiliateMerchant {
    /** Paramètre `awinmid`. */
    awinmid: string;
    /** Domaine canonique, sans sous-domaine ni `www.`. */
    domain: string;
    /** URL canonique ouverte par l'utilisateur, avant tracking. */
    url: string;
    /** Nom affiché. */
    label: string;
    /** Usage en une ligne — jamais un argument de vente. */
    tagline: string;
}

/**
 * Marchands signés, dans l'ordre du cycle de vie d'un voyage : on assure en
 * réservant, on cale les trajets ensuite, la data juste avant de partir, les
 * visites sur place. Ordre statique, pas de carrousel.
 */
export const AFFILIATE_MERCHANTS: AffiliateMerchant[] = [
    {
        awinmid: "128757",
        domain: "hellosafe.fr",
        url: "https://hellosafe.fr",
        label: "HelloSafe",
        tagline: "Assurance annulation",
    },
    {
        awinmid: "110874",
        domain: "flixbus.fr",
        url: "https://www.flixbus.fr",
        label: "FlixBus",
        tagline: "Trajets en bus",
    },
    {
        awinmid: "131739",
        domain: "esimforu.app",
        url: "https://esimforu.app",
        label: "eSIM For U",
        tagline: "Data à l'étranger",
    },
    {
        awinmid: "7437",
        domain: "tiqets.com",
        url: "https://www.tiqets.com",
        label: "Tiqets",
        tagline: "Billets de visite",
    },
];

/** Table domaine -> `awinmid`, dérivée du catalogue (pas de seconde liste). */
const ADVERTISER_BY_DOMAIN: Record<string, string> = Object.fromEntries(
    AFFILIATE_MERCHANTS.map((merchant) => [merchant.domain, merchant.awinmid])
);

/** Retire le `www.` et normalise la casse. */
const normaliseHostname = (hostname: string): string =>
    hostname.toLowerCase().replace(/^www\./, "");

/**
 * `awinmid` d'un hostname : match exact, puis en remontant les sous-domaines
 * (`global.flixbus.com` -> `flixbus.fr` ne matche pas, `www.flixbus.fr` oui).
 * Aucun match sur un TLD nu : le candidat garde toujours au moins deux labels.
 */
const findAdvertiserId = (hostname: string): string | undefined => {
    const labels = normaliseHostname(hostname).split(".");
    for (let i = 0; i < labels.length - 1; i++) {
        const advertiserId = ADVERTISER_BY_DOMAIN[labels.slice(i).join(".")];
        if (advertiserId)
            return advertiserId;
    }
    return undefined;
};

interface BuildAwinUrlParams {
    /** URL de destination, telle qu'elle doit être atteinte. */
    url: string;
    advertiserId: string;
    publisherId: string;
    clickRef?: AffiliateSurface;
}

/**
 * Construit le lien tracké. `ued` est encodé **une seule fois** : Awin le
 * décode et redirige, un double encodage casse la destination.
 *
 * La query est assemblée à la main plutôt qu'avec `URLSearchParams` : celui de
 * React Native (`Libraries/Blob/URLSearchParams.js`) remplace `%20` par `+`,
 * et Awin ne redécode pas `+` en espace — une URL de destination contenant une
 * espace arriverait cassée.
 */
export const buildAwinUrl = ({ url, advertiserId, publisherId, clickRef }: BuildAwinUrlParams): string => {
    const query = [
        `awinmid=${encodeURIComponent(advertiserId)}`,
        `awinaffid=${encodeURIComponent(publisherId)}`,
        `ued=${encodeURIComponent(url)}`,
    ];
    if (clickRef)
        query.push(`clickref=${encodeURIComponent(clickRef)}`);
    return `${AWIN_TRACKING_BASE}?${query.join("&")}`;
};

/**
 * URL à ouvrir pour `url`. Fail-open : sans publisher ID, sans annonceur
 * connu, sur un schéma non web (`geo:`, `mailto:`) ou sur une URL malformée,
 * l'URL canonique est retournée inchangée.
 */
export const resolveAffiliateUrl = (url: string, surface?: AffiliateSurface): string => {
    if (!AWIN_PUBLISHER_ID)
        return url;
    try {
        const parsed = new URL(url);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
            return url;
        const advertiserId = findAdvertiserId(parsed.hostname);
        if (!advertiserId)
            return url;
        return buildAwinUrl({
            url,
            advertiserId,
            publisherId: AWIN_PUBLISHER_ID,
            clickRef: surface,
        });
    } catch {
        return url;
    }
};

/** Lien tracké d'un marchand du catalogue, pour les surfaces qui l'affichent. */
export const merchantTrackedUrl = (merchant: AffiliateMerchant, surface: AffiliateSurface): string =>
    resolveAffiliateUrl(merchant.url, surface);

/**
 * Dépile UN wrapper Awin valide : ramène un lien tracké à sa destination
 * (paramètre `ued`). Fail-open : hostname non Awin, `ued` absent, décodage ou
 * destination invalides → l'URL d'entrée est retournée inchangée. Le `ued`
 * est extrait par regex puis décodé une seule fois (decodeURIComponent), en
 * miroir exact de l'encodage de buildAwinUrl — URLSearchParams ne doit pas
 * intervenir (son parsing RN traite `+` comme un espace).
 */
const unwrapAwinWrapper = (url: string): string => {
    try {
        const parsed = new URL(url);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
            return url;
        if (normaliseHostname(parsed.hostname) !== "awin1.com")
            return url;
        const match = /[?&]ued=([^&]*)/.exec(parsed.search);
        if (!match)
            return url;
        const destination = decodeURIComponent(match[1]);
        const canonical = new URL(destination);
        if (canonical.protocol !== "http:" && canonical.protocol !== "https:")
            return url;
        return destination;
    } catch {
        return url;
    }
};

/** Borne de dépilement : chaque tour retire un wrapper, l'imbrication réelle
 *  est de 1 ou 2 niveaux ; la borne évite tout emballement pathologique
 *  (imbrication profonde ou cycle de wrappers). Au-delà, la canonisation
 *  fail closed — cf. canonicalizeAffiliateUrl. */
const MAX_UNWRAP_DEPTH = 5;

/**
 * Sens inverse de resolveAffiliateUrl : ramène un lien tracké Awin à son URL
 * canonique. C'est le point d'assainissement unique — les formulaires de liens
 * l'utilisent avant preview et persistance pour qu'aucun lien tracké
 * (awinaffid inclus) ne soit stocké, partagé aux participants ou soumis au
 * scraper /link-preview.
 *
 * Un lien tracké peut en envelopper un autre : chaque wrapper valide est
 * dépilé jusqu'à l'URL marchand finale, qui est laissée inchangée. Les appels
 * répétés aboutissent ainsi toujours à la même URL (canonisation idempotente) —
 * le formulaire et le hook de preview ne divergent plus sur un lien imbriqué,
 * et le fallback de preview persiste l'URL demandée au scraper.
 *
 * Idempotence garantie pour TOUTE entrée : si la borne est atteinte sans
 * point fixe (imbrication plus profonde que MAX_UNWRAP_DEPTH, ou cycle de
 * wrappers), la fonction fail closed et rend l'URL d'origine inchangée —
 * f(f(x)) === f(x) y compris sur ces entrées pathologiques, bornée par la
 * boucle. Une imbrication de exactement MAX_UNWRAP_DEPTH niveaux dépile
 * toujours complètement.
 */
export const canonicalizeAffiliateUrl = (url: string): string => {
    let current = url;
    for (let depth = 0; depth < MAX_UNWRAP_DEPTH; depth++) {
        const unwrapped = unwrapAwinWrapper(current);
        if (unwrapped === current)
            return current;
        current = unwrapped;
    }
    // Borne atteinte : si l'URL est encore dépilable, l'imbrication dépasse
    // la borne (ou cycle) — fail closed, entrée rendue inchangée pour
    // préserver l'idempotence. Sinon le point fixe est atteint pile à la
    // borne : l'URL finale est rendue.
    return unwrapAwinWrapper(current) === current ? current : url;
};
