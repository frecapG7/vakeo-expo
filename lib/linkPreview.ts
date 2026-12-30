import type { HousingPollOption, Link } from "../types/models";
import type { LinkPreview } from "../types/responses";
import { canonicalizeAffiliateUrl } from "./awin";

/** View model prêt pour l'UI : médias textuels et domaine toujours explicites. */
export interface LinkPreviewViewModel extends Omit<LinkPreview, "description" | "image" | "icon"> {
    description: string;
    image: string;
    icon: string;
    hostname: string;
}

/** Champs persistables d'un Link créé depuis une preview. */
export type LinkPreviewLinkPayload = Pick<Link, "url" | "title" | "description" | "image" | "icon">;

/** Champs persistables d'une option HousingPoll créée depuis une preview. */
export type LinkPreviewHousingPollOptionPayload = Pick<HousingPollOption, "url" | "title" | "image" | "icon">;

export const LINK_PREVIEW_FALLBACK_MESSAGE = "Prévisualisation partielle";

export const getLinkPreviewHostname = (url: string): string => {
    try {
        return new URL(url).hostname;
    } catch {
        return "";
    }
};

/**
 * Mappe le DTO direct vers l'UI sans propager son enveloppe ni ses champs
 * techniques dans les modèles persistés. Seul un fallback sans metadataUrl
 * est générique : un fallback home conserve les métadonnées reçues.
 */
export const toLinkPreviewViewModel = (preview: LinkPreview): LinkPreviewViewModel => {
    const url = canonicalizeAffiliateUrl(preview.url);
    const hostname = getLinkPreviewHostname(url);
    const isGenericFallback = preview.fallback && preview.metadataUrl === null;

    return {
        url,
        title: isGenericFallback ? hostname : preview.title,
        description: isGenericFallback ? "" : preview.description ?? "",
        image: isGenericFallback ? "" : preview.image ?? "",
        icon: isGenericFallback ? "" : preview.icon ?? "",
        fallback: preview.fallback,
        fallbackReason: preview.fallbackReason,
        siteUrl: preview.siteUrl,
        metadataUrl: preview.metadataUrl,
        hostname,
    };
};

/** Reconstruction whitelistée : aucun champ technique du DTO ne fuit dans Link. */
export const toLinkPayload = (preview: LinkPreview): LinkPreviewLinkPayload => {
    const viewModel = toLinkPreviewViewModel(preview);
    return {
        url: viewModel.url,
        title: viewModel.title,
        description: viewModel.description,
        image: viewModel.image,
        icon: viewModel.icon,
    };
};

export interface LinkPreviewRequestGuard {
    begin: () => number;
    invalidate: () => void;
    isCurrent: (requestId: number) => boolean;
}

/**
 * Garde locale à un formulaire : invalide aussi une réponse en vol lorsqu'aucune
 * nouvelle requête ne remplacera pas celle du hook (clear, URL invalide, unmount).
 */
export const createLinkPreviewRequestGuard = (): LinkPreviewRequestGuard => {
    let latestRequestId = 0;

    return {
        begin: () => ++latestRequestId,
        invalidate: () => {
            latestRequestId += 1;
        },
        isCurrent: (requestId) => requestId === latestRequestId,
    };
};

/** Résout et mappe uniquement la réponse encore courante ; null ne change rien. */
export const resolveLinkPreviewPayload = async (
    request: Promise<LinkPreview | null>,
    guard: LinkPreviewRequestGuard,
    requestId: number
): Promise<LinkPreviewLinkPayload | null> => {
    const preview = await request;
    if (preview === null || !guard.isCurrent(requestId))
        return null;

    return toLinkPayload(preview);
};

/** Reconstruction whitelistée pour HousingPollOption (qui n'a pas de description). */
export const toHousingPollOptionPayload = (preview: LinkPreview): LinkPreviewHousingPollOptionPayload => {
    const viewModel = toLinkPreviewViewModel(preview);
    return {
        url: viewModel.url,
        title: viewModel.title,
        image: viewModel.image,
        icon: viewModel.icon,
    };
};

export interface LinkPreviewFieldIdentity {
    id: string;
}

export interface HousingPollOptionUpdate {
    index: number;
    payload: LinkPreviewHousingPollOptionPayload;
}

/** Résout la cible au settlement, après d'éventuelles suppressions ou réorganisations. */
export const resolveHousingPollOptionUpdate = (
    fields: readonly LinkPreviewFieldIdentity[],
    fieldId: string,
    preview: LinkPreview | null,
    guard: LinkPreviewRequestGuard,
    requestId: number
): HousingPollOptionUpdate | null => {
    if (preview === null || !guard.isCurrent(requestId))
        return null;

    const index = fields.findIndex((field) => field.id === fieldId);
    if (index === -1)
        return null;

    return { index, payload: toHousingPollOptionPayload(preview) };
};

export interface LinkPreviewLoadingState {
    fieldId: string;
    requestId: number;
}

/** Ne libère que la requête qui se termine ; une preview plus récente reste pending. */
export const settleLinkPreviewLoading = (
    loading: LinkPreviewLoadingState | null,
    fieldId: string,
    requestId: number
): LinkPreviewLoadingState | null =>
    loading?.fieldId === fieldId && loading.requestId === requestId ? null : loading;

/**
 * Validation dédiée aux previews : HTTPS explicite, hostname avec point et sans
 * point initial, sans identifiants ni port non standard. Le port 443 explicite
 * est normalisé à "" par URL et accepté.
 */
export const isValidLinkPreviewUrl = (url: string): boolean => {
    if (!/^https:\/\//i.test(url))
        return false;

    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:"
            && parsed.hostname !== ""
            && parsed.hostname.includes(".")
            && !parsed.hostname.startsWith(".")
            && parsed.username === ""
            && parsed.password === ""
            && (parsed.port === "" || parsed.port === "443");
    } catch {
        return false;
    }
};

/** Valide la destination canonique, y compris lorsqu'un wrapper Awin est saisi. */
export const isValidLinkPreviewInput = (url: string): boolean =>
    isValidLinkPreviewUrl(canonicalizeAffiliateUrl(url));

interface LinkPreviewSubmissionState {
    isPreviewPending: boolean;
    isSubmitting?: boolean;
    isDirty?: boolean;
}

/** Règle commune aux CTA qui ne doivent pas soumettre pendant une preview. */
export const isLinkPreviewSubmissionBlocked = ({
    isPreviewPending,
    isSubmitting = false,
    isDirty = true,
}: LinkPreviewSubmissionState): boolean =>
    isPreviewPending || isSubmitting || !isDirty;
