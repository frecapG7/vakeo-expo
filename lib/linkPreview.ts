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

const getHostname = (url: string): string => {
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
    const hostname = getHostname(url);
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

/**
 * Validation dédiée aux previews : HTTPS explicite, sans identifiants et sans
 * port non standard. Le port 443 explicite est normalisé à "" par URL et accepté.
 */
export const isValidLinkPreviewUrl = (url: string): boolean => {
    if (!/^https:\/\//i.test(url))
        return false;

    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:"
            && parsed.hostname !== ""
            && parsed.username === ""
            && parsed.password === ""
            && (parsed.port === "" || parsed.port === "443");
    } catch {
        return false;
    }
};
