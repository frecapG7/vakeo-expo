import { v3Path } from "@/lib/api-v3";
import { canonicalizeAffiliateUrl } from "@/lib/awin";
import axios from "@/lib/axios";
import { isValidLinkPreviewUrl } from "@/lib/linkPreview";
import type { LinkPreview } from "@/types/responses";

export interface LinkPreviewState {
    preview: LinkPreview | null;
    isPending: boolean;
    error: Error | null;
}

export interface LinkPreviewController {
    getState: () => LinkPreviewState;
    subscribe: (listener: () => void) => () => void;
    /**
     * Retourne la preview courante, ou null si cette requête a été supplantée
     * ou invalidée. Seule l'erreur de la requête courante est rejetée.
     */
    mutateAsync: (url: string) => Promise<LinkPreview | null>;
    /** Invalide les requêtes en vol, notamment au démontage du hook. */
    invalidate: () => void;
}

const initialState = (): LinkPreviewState => ({
    preview: null,
    isPending: false,
    error: null,
});

const postLinkPreview = async (url: string): Promise<LinkPreview> => {
    // Jamais de lien tracké au scraper : validation et requête portent sur la
    // même URL canonique, sans diffuser awinaffid au backend.
    const canonicalUrl = canonicalizeAffiliateUrl(url);
    if (!isValidLinkPreviewUrl(canonicalUrl)) {
        throw new Error(
            "URL de prévisualisation invalide : utilisez une URL HTTPS sans identifiants ni port non standard."
        );
    }

    const response = await axios.post<LinkPreview>(v3Path("/link-preview"), {
        url: canonicalUrl,
    });
    return response.data;
};

const toError = (cause: unknown): Error => {
    if (cause instanceof Error)
        return cause;
    return new Error(typeof cause === "string" ? cause : "La prévisualisation du lien a échoué.");
};

/**
 * Contrôleur sans React : latest-request-wins est propre à chaque instance.
 * Les requêtes ne sont pas annulées, car l'intercepteur Axios ne distingue pas
 * une annulation ; leurs settlements obsolètes sont simplement ignorés.
 */
export const createLinkPreviewController = (): LinkPreviewController => {
    let latestRequestId = 0;
    let state = initialState();
    const listeners = new Set<() => void>();

    const setState = (nextState: LinkPreviewState): void => {
        state = nextState;
        listeners.forEach((listener) => listener());
    };

    const mutateAsync = async (url: string): Promise<LinkPreview | null> => {
        const requestId = ++latestRequestId;
        setState({ preview: null, isPending: true, error: null });

        try {
            const preview = await postLinkPreview(url);
            if (requestId !== latestRequestId)
                return null;

            setState({ preview, isPending: false, error: null });
            return preview;
        } catch (cause) {
            if (requestId !== latestRequestId)
                return null;

            const error = toError(cause);
            setState({ preview: null, isPending: false, error });
            throw error;
        }
    };

    return {
        getState: () => state,
        subscribe: (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        mutateAsync,
        invalidate: () => {
            latestRequestId += 1;
            if (state.preview !== null || state.isPending || state.error !== null)
                setState(initialState());
        },
    };
};
