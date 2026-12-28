import { describe, expect, it } from "@jest/globals";
import type { LinkPreview } from "../types/responses";
import { buildAwinUrl } from "./awin";
import {
    createLinkPreviewRequestGuard,
    isLinkPreviewSubmissionBlocked,
    isValidLinkPreviewInput,
    isValidLinkPreviewUrl,
    resolveHousingPollOptionUpdate,
    resolveLinkPreviewPayload,
    settleLinkPreviewLoading,
    toHousingPollOptionPayload,
    toLinkPayload,
    toLinkPreviewViewModel,
} from "./linkPreview";

const makePreview = (overrides: Partial<LinkPreview> = {}): LinkPreview => ({
    url: "https://example.com/articles/1",
    title: "Article Example",
    description: "Description de l'article",
    image: "https://example.com/image.jpg",
    icon: "https://example.com/icon.png",
    fallback: false,
    fallbackReason: null,
    siteUrl: "https://example.com",
    metadataUrl: "https://metadata.example.com/article/1",
    ...overrides,
});

describe("toLinkPreviewViewModel", () => {
    it("mappe un objet DTO direct, sans enveloppe success/data", () => {
        const response: LinkPreview = {
            url: "https://example.com/direct",
            title: "Lien direct",
            description: "Description directe",
            image: "https://example.com/direct.jpg",
            icon: "https://example.com/direct.png",
            fallback: false,
            fallbackReason: null,
            siteUrl: "https://example.com",
            metadataUrl: null,
        };

        const viewModel = toLinkPreviewViewModel(response);

        expect(viewModel).toEqual({
            ...response,
            hostname: "example.com",
        });
        expect(viewModel).not.toHaveProperty("success");
        expect(viewModel).not.toHaveProperty("data");
    });

    it("canonise une URL Awin et reste idempotent", () => {
        const destination = "https://www.tiqets.com/en/colosseum?utm_source=app#top";
        const tracked = buildAwinUrl({
            url: destination,
            advertiserId: "7437",
            publisherId: "2667070",
            clickRef: "links",
        });

        const once = toLinkPreviewViewModel(makePreview({ url: tracked }));
        const twice = toLinkPreviewViewModel(once);

        expect(once.url).toBe(destination);
        expect(twice.url).toBe(destination);
        expect(toLinkPayload(once).url).toBe(destination);
        expect(toHousingPollOptionPayload(once).url).toBe(destination);
    });

    it("normalise description, image et icon null en chaînes vides", () => {
        const viewModel = toLinkPreviewViewModel(makePreview({
            description: null,
            image: null,
            icon: null,
        }));

        expect(viewModel.description).toBe("");
        expect(viewModel.image).toBe("");
        expect(viewModel.icon).toBe("");
    });

    it("conserve les métadonnées d'un succès direct même sans metadataUrl", () => {
        const viewModel = toLinkPreviewViewModel(makePreview({ metadataUrl: null }));

        expect(viewModel).toMatchObject({
            url: "https://example.com/articles/1",
            title: "Article Example",
            description: "Description de l'article",
            image: "https://example.com/image.jpg",
            icon: "https://example.com/icon.png",
            fallback: false,
            fallbackReason: null,
            metadataUrl: null,
            hostname: "example.com",
        });
    });

    it("conserve les métadonnées d'un fallback home avec metadataUrl", () => {
        const metadataUrl = "https://metadata.example.com/home?url=https%3A%2F%2Fexample.com";
        const viewModel = toLinkPreviewViewModel(makePreview({
            title: "Example — accueil",
            description: "Métadonnées de secours du site",
            fallback: true,
            fallbackReason: "bot_blocked",
            siteUrl: "https://example.com/home",
            metadataUrl,
        }));

        expect(viewModel).toMatchObject({
            title: "Example — accueil",
            description: "Métadonnées de secours du site",
            image: "https://example.com/image.jpg",
            icon: "https://example.com/icon.png",
            fallback: true,
            fallbackReason: "bot_blocked",
            siteUrl: "https://example.com/home",
            metadataUrl,
        });
    });

    it("conserve le titre d'un fallback home sans média et expose son domaine", () => {
        const viewModel = toLinkPreviewViewModel(makePreview({
            url: "https://sub.example.com/un/chemin",
            title: "Example — accueil",
            description: null,
            image: null,
            icon: null,
            fallback: true,
            fallbackReason: "bot_blocked",
            metadataUrl: "https://metadata.example.com/home",
        }));

        expect(viewModel).toMatchObject({
            title: "Example — accueil",
            description: "",
            image: "",
            icon: "",
            hostname: "sub.example.com",
            fallback: true,
        });
    });

    it("produit une carte domaine avec médias vides pour un fallback générique", () => {
        const viewModel = toLinkPreviewViewModel(makePreview({
            url: "https://sub.example.com:443/un/chemin",
            title: "Titre technique à ignorer",
            description: "Description technique à ignorer",
            fallback: true,
            fallbackReason: "fetch_error",
            metadataUrl: null,
        }));

        expect(viewModel).toMatchObject({
            url: "https://sub.example.com:443/un/chemin",
            title: "sub.example.com",
            hostname: "sub.example.com",
            description: "",
            image: "",
            icon: "",
            fallback: true,
            fallbackReason: "fetch_error",
            metadataUrl: null,
        });
    });
});

describe("payloads persistés", () => {
    const genericFallback = makePreview({
        url: "https://sub.example.com/un/chemin",
        title: "Titre technique à ignorer",
        description: "Description technique à ignorer",
        fallback: true,
        fallbackReason: "fetch_error",
        siteUrl: "https://metadata.example.com/technical",
        metadataUrl: null,
    });

    it("whiteliste les champs Link sans fuite technique", () => {
        const payload = toLinkPayload(genericFallback);

        expect(payload).toEqual({
            url: "https://sub.example.com/un/chemin",
            title: "sub.example.com",
            description: "",
            image: "",
            icon: "",
        });
        expect(payload).not.toHaveProperty("fallback");
        expect(payload).not.toHaveProperty("fallbackReason");
        expect(payload).not.toHaveProperty("siteUrl");
        expect(payload).not.toHaveProperty("metadataUrl");
    });

    it("whiteliste les champs HousingPollOption sans fuite technique", () => {
        const payload = toHousingPollOptionPayload(genericFallback);

        expect(payload).toEqual({
            url: "https://sub.example.com/un/chemin",
            title: "sub.example.com",
            image: "",
            icon: "",
        });
        expect(payload).not.toHaveProperty("description");
        expect(payload).not.toHaveProperty("fallback");
        expect(payload).not.toHaveProperty("fallbackReason");
        expect(payload).not.toHaveProperty("siteUrl");
        expect(payload).not.toHaveProperty("metadataUrl");
    });
    it("conserve la description d'un fallback home dans le payload Link", () => {
        const payload = toLinkPayload(makePreview({
            title: "Example — accueil",
            description: "Métadonnées de secours du site",
            fallback: true,
            fallbackReason: "bot_blocked",
            metadataUrl: "https://metadata.example.com/home",
        }));

        expect(payload).toMatchObject({
            title: "Example — accueil",
            description: "Métadonnées de secours du site",
            image: "https://example.com/image.jpg",
            icon: "https://example.com/icon.png",
        });
    });
});

// Aucun renderer de composants React Native n'est installé : ces tests exercent
// les helpers purs réellement appelés par LinkForm, BottomAccommodationForm,
// HousingOptionsForm, new-option et les CTA, sans prétendre couvrir leur rendu
// ou leurs effets React. Les tests FormLink couvrent séparément sa règle pure.
describe("resolveLinkPreviewPayload", () => {
    it("mappe explicitement tous les champs persistables de la réponse courante", async () => {
        const guard = createLinkPreviewRequestGuard();
        const requestId = guard.begin();
        const preview = makePreview({
            url: "https://example.com/canonical",
            title: "Titre canonique",
            description: "Description canonique",
            image: "https://example.com/canonical.jpg",
            icon: "https://example.com/canonical.png",
        });

        await expect(
            resolveLinkPreviewPayload(Promise.resolve(preview), guard, requestId)
        ).resolves.toEqual({
            url: "https://example.com/canonical",
            title: "Titre canonique",
            description: "Description canonique",
            image: "https://example.com/canonical.jpg",
            icon: "https://example.com/canonical.png",
        });
    });

    it("retourne null sans mapper une réponse nulle", async () => {
        const guard = createLinkPreviewRequestGuard();
        const requestId = guard.begin();

        await expect(
            resolveLinkPreviewPayload(Promise.resolve(null), guard, requestId)
        ).resolves.toBeNull();
    });

    it("ignore une réponse partie puis invalidée sans nouvelle requête", async () => {
        const guard = createLinkPreviewRequestGuard();
        const requestId = guard.begin();
        let resolveRequest!: (preview: LinkPreview) => void;
        const request = new Promise<LinkPreview>((resolve) => {
            resolveRequest = resolve;
        });
        const result = resolveLinkPreviewPayload(request, guard, requestId);

        guard.invalidate();
        resolveRequest(makePreview({ title: "Réponse obsolète" }));

        await expect(result).resolves.toBeNull();
    });

    it("ignore l'ancienne réponse lorsqu'une nouvelle requête a commencé", async () => {
        const guard = createLinkPreviewRequestGuard();
        const oldRequestId = guard.begin();
        const newRequestId = guard.begin();

        await expect(
            resolveLinkPreviewPayload(
                Promise.resolve(makePreview({ title: "Ancienne URL" })),
                guard,
                oldRequestId
            )
        ).resolves.toBeNull();
        expect(guard.isCurrent(newRequestId)).toBe(true);
    });
});

describe("resolveHousingPollOptionUpdate", () => {
    it("retrouve l'index actuel après réorganisation et whiteliste le payload", () => {
        const guard = createLinkPreviewRequestGuard();
        const requestId = guard.begin();
        const preview = makePreview({
            url: "https://example.com/canonical",
            title: "Hébergement canonique",
            image: null,
            icon: null,
        });

        const result = resolveHousingPollOptionUpdate(
            [{ id: "autre" }, { id: "derniere" }, { id: "cible" }],
            "cible",
            preview,
            guard,
            requestId
        );

        expect(result).toEqual({
            index: 2,
            payload: {
                url: "https://example.com/canonical",
                title: "Hébergement canonique",
                image: "",
                icon: "",
            },
        });
        expect(result?.payload).not.toHaveProperty("description");
        expect(result?.payload).not.toHaveProperty("fallback");
        expect(result?.payload).not.toHaveProperty("fallbackReason");
        expect(result?.payload).not.toHaveProperty("siteUrl");
        expect(result?.payload).not.toHaveProperty("metadataUrl");
    });

    it("ne cible aucun index si l'option a été supprimée pendant le vol", () => {
        const guard = createLinkPreviewRequestGuard();
        const requestId = guard.begin();

        expect(resolveHousingPollOptionUpdate(
            [{ id: "autre" }],
            "supprimee",
            makePreview(),
            guard,
            requestId
        )).toBeNull();
    });

    it("ne produit aucun update pour une réponse null", () => {
        const guard = createLinkPreviewRequestGuard();
        const requestId = guard.begin();

        expect(resolveHousingPollOptionUpdate(
            [{ id: "cible" }],
            "cible",
            null,
            guard,
            requestId
        )).toBeNull();
    });

    it("ne produit aucun update pour une réponse obsolète", () => {
        const guard = createLinkPreviewRequestGuard();
        const oldRequestId = guard.begin();
        guard.begin();

        expect(resolveHousingPollOptionUpdate(
            [{ id: "cible" }],
            "cible",
            makePreview({ title: "Ancienne réponse" }),
            guard,
            oldRequestId
        )).toBeNull();
    });
});

describe("settleLinkPreviewLoading", () => {
    it("ne libère pas la nouvelle option quand l'ancienne requête se termine", () => {
        const guard = createLinkPreviewRequestGuard();
        const oldRequestId = guard.begin();
        const newRequestId = guard.begin();
        const newLoading = { fieldId: "nouvelle", requestId: newRequestId };

        expect(settleLinkPreviewLoading(newLoading, "ancienne", oldRequestId)).toBe(newLoading);
        expect(settleLinkPreviewLoading(newLoading, "nouvelle", newRequestId)).toBeNull();
    });

    it("ne libère pas une nouvelle requête sur la même option par un ancien finally", () => {
        const guard = createLinkPreviewRequestGuard();
        const oldRequestId = guard.begin();
        const newRequestId = guard.begin();
        const newLoading = { fieldId: "cible", requestId: newRequestId };

        expect(settleLinkPreviewLoading(newLoading, "cible", oldRequestId)).toBe(newLoading);
        expect(settleLinkPreviewLoading(newLoading, "cible", newRequestId)).toBeNull();
    });
});

describe("isLinkPreviewSubmissionBlocked", () => {
    it.each([
        [{ isPreviewPending: true }, true],
        [{ isPreviewPending: false, isSubmitting: true }, true],
        [{ isPreviewPending: false, isDirty: false }, true],
        [{ isPreviewPending: true, isSubmitting: true, isDirty: false }, true],
        [{ isPreviewPending: false }, false],
        [{ isPreviewPending: false, isSubmitting: false, isDirty: true }, false],
    ])("calcule le blocage du CTA pour %j", (state, expected) => {
        expect(isLinkPreviewSubmissionBlocked(state)).toBe(expected);
    });
});

describe("isValidLinkPreviewUrl", () => {
    it.each([
        ["http", "http://example.com/path"],
        ["scheme absent", "example.com/path"],
        ["hostname sans point", "https://a"],
        ["hostname commençant par un point", "https://.com"],
        ["username", "https://user@example.com/path"],
        ["password", "https://:secret@example.com/path"],
        ["credentials complets", "https://user:secret@example.com/path"],
        ["port non 443", "https://example.com:8443/path"],
        ["URL HTTPS mal formée", "https:example.com"],
    ])("refuse %s", (_case, url) => {
        expect(isValidLinkPreviewUrl(url)).toBe(false);
    });

    it.each([
        "https://example.com",
        "https://sub.example.com/path",
        "https://example.com:443/path?query=value#fragment",
        "HTTPS://SUB.EXAMPLE.COM/path",
    ])("accepte l'URL HTTPS valide %s", (url) => {
        expect(isValidLinkPreviewUrl(url)).toBe(true);
    });
});

describe("isValidLinkPreviewInput", () => {
    it("valide la destination HTTPS canonique d'un wrapper Awin", () => {
        const tracked = buildAwinUrl({
            url: "https://example.com/destination",
            advertiserId: "7437",
            publisherId: "2667070",
        });

        expect(isValidLinkPreviewInput(tracked)).toBe(true);
    });

    it("refuse un wrapper Awin HTTPS dont la destination canonique est HTTP", () => {
        const tracked = buildAwinUrl({
            url: "http://example.com/insecure",
            advertiserId: "7437",
            publisherId: "2667070",
        });

        expect(isValidLinkPreviewInput(tracked)).toBe(false);
    });

    it("refuse une URL directe HTTP même si le wrapper serait accepté", () => {
        expect(isValidLinkPreviewInput("http://example.com/insecure")).toBe(false);
    });
});
