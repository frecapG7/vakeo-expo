import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { JSDOM } from "jsdom";
import { act, createElement, type ReactNode } from "react";
import { v3Path } from "@/lib/api-v3";
import { buildAwinUrl } from "@/lib/awin";
import axios from "@/lib/axios";
import type { LinkPreview } from "@/types/responses";
import { createLinkPreviewController } from "./linkPreviewController";
import { usePostLinkPreview } from "./useLinkPreview";

jest.mock("@/lib/axios", () => ({
    __esModule: true,
    default: { post: jest.fn() },
}));

// @types/react-dom n'est pas une dépendance du projet : typer ces seuls accès
// sans installer de package ni affaiblir le contrat du hook.
const { renderToStaticMarkup } = jest.requireActual<{
    renderToStaticMarkup: (element: ReactNode) => string;
}>("react-dom/server");
interface PreviewResponse {
    data: LinkPreview;
}

type PostMock = jest.MockedFunction<
    (path: string, body: { url: string }) => Promise<PreviewResponse>
>;

interface Deferred<T> {
    promise: Promise<T>;
    resolve: (value: T) => void;
    reject: (reason: Error) => void;
}

const postMock = axios.post as unknown as PostMock;

const makePreview = (url = "https://example.com/articles/1"): LinkPreview => ({
    url,
    title: "Article Example",
    description: "Description de l'article",
    image: "https://example.com/image.jpg",
    icon: "https://example.com/icon.png",
    fallback: false,
    fallbackReason: null,
    siteUrl: "https://example.com",
    metadataUrl: "https://metadata.example.com/article/1",
});

const createDeferred = <T,>(): Deferred<T> => {
    let resolve!: (value: T) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((resolvePromise, rejectPromise) => {
        resolve = resolvePromise;
        reject = rejectPromise;
    });
    return {
        promise,
        resolve,
        reject: (reason: Error) => reject(reason),
    };
};

beforeEach(() => {
    postMock.mockReset();
});

describe("contrat POST /link-preview", () => {
    it("retourne response.data directement, sans enveloppe success/data", async () => {
        const preview = makePreview();
        postMock.mockResolvedValue({ data: preview });
        const controller = createLinkPreviewController();

        await expect(controller.mutateAsync(preview.url)).resolves.toBe(preview);

        expect(postMock).toHaveBeenCalledWith(v3Path("/link-preview"), { url: preview.url });
        expect(controller.getState()).toEqual({ preview, isPending: false, error: null });
        expect(preview).not.toHaveProperty("success");
        expect(preview).not.toHaveProperty("data");
    });

    it("canonise une URL Awin dans le body avant la requête", async () => {
        const destination = "https://www.tiqets.com/en/colosseum?utm_source=app#top";
        const tracked = buildAwinUrl({
            url: destination,
            advertiserId: "7437",
            publisherId: "2667070",
            clickRef: "links",
        });
        postMock.mockResolvedValue({ data: makePreview(destination) });
        const controller = createLinkPreviewController();

        await controller.mutateAsync(tracked);

        expect(postMock).toHaveBeenCalledWith(v3Path("/link-preview"), { url: destination });
        expect(postMock.mock.calls[0][1].url).not.toContain("awinaffid");
    });

    it.each([
        ["HTTP", "http://example.com/path"],
        ["scheme absent", "example.com/path"],
        ["hostname sans point", "https://a"],
        ["hostname mal formé", "https://.com"],
        ["credentials", "https://user:secret@example.com/path"],
        ["port invalide", "https://example.com:8443/path"],
    ])("rejette %s avant axios", async (_case, url) => {
        const controller = createLinkPreviewController();

        await expect(controller.mutateAsync(url)).rejects.toThrow(
            "URL de prévisualisation invalide"
        );

        expect(postMock).not.toHaveBeenCalled();
        expect(controller.getState().isPending).toBe(false);
        expect(controller.getState().error).toBeInstanceOf(Error);
    });

    it("valide l'URL canonique extraite d'Awin, pas seulement le wrapper HTTPS", async () => {
        const tracked = buildAwinUrl({
            url: "http://example.com/insecure",
            advertiserId: "7437",
            publisherId: "2667070",
        });
        const controller = createLinkPreviewController();

        await expect(controller.mutateAsync(tracked)).rejects.toThrow(
            "URL de prévisualisation invalide"
        );
        expect(postMock).not.toHaveBeenCalled();
    });

    it("propage et expose l'erreur de la requête courante", async () => {
        const networkError = new Error("Network unavailable");
        postMock.mockRejectedValue(networkError);
        const controller = createLinkPreviewController();

        await expect(
            controller.mutateAsync("https://example.com/failure")
        ).rejects.toBe(networkError);

        expect(controller.getState()).toEqual({
            preview: null,
            isPending: false,
            error: networkError,
        });
    });
});

describe("latest-request-wins", () => {
    it("retient seule la plus récente quand les deferred sont résolus en ordre inverse", async () => {
        const oldest = createDeferred<PreviewResponse>();
        const newest = createDeferred<PreviewResponse>();
        postMock.mockReturnValueOnce(oldest.promise).mockReturnValueOnce(newest.promise);
        const controller = createLinkPreviewController();
        const oldPreview = makePreview("https://old.example.com");
        const newPreview = makePreview("https://new.example.com");

        const oldRequest = controller.mutateAsync(oldPreview.url);
        const newRequest = controller.mutateAsync(newPreview.url);

        newest.resolve({ data: newPreview });
        await expect(newRequest).resolves.toBe(newPreview);
        expect(controller.getState()).toEqual({
            preview: newPreview,
            isPending: false,
            error: null,
        });

        oldest.resolve({ data: oldPreview });
        await expect(oldRequest).resolves.toBeNull();
        expect(controller.getState()).toEqual({
            preview: newPreview,
            isPending: false,
            error: null,
        });
    });

    it("ignore une ancienne erreur si une requête plus récente existe", async () => {
        const oldest = createDeferred<PreviewResponse>();
        const newest = createDeferred<PreviewResponse>();
        postMock.mockReturnValueOnce(oldest.promise).mockReturnValueOnce(newest.promise);
        const controller = createLinkPreviewController();
        const newPreview = makePreview("https://new.example.com");

        const oldRequest = controller.mutateAsync("https://old.example.com");
        const newRequest = controller.mutateAsync(newPreview.url);
        oldest.reject(new Error("Old request failed"));

        await expect(oldRequest).resolves.toBeNull();
        expect(controller.getState()).toEqual({
            preview: null,
            isPending: true,
            error: null,
        });

        newest.resolve({ data: newPreview });
        await expect(newRequest).resolves.toBe(newPreview);
        expect(controller.getState().error).toBeNull();
    });

    it("garde pending sur la requête récente quand une ancienne se termine", async () => {
        const oldest = createDeferred<PreviewResponse>();
        const newest = createDeferred<PreviewResponse>();
        postMock.mockReturnValueOnce(oldest.promise).mockReturnValueOnce(newest.promise);
        const controller = createLinkPreviewController();
        const newPreview = makePreview("https://new.example.com");

        const oldRequest = controller.mutateAsync("https://old.example.com");
        const newRequest = controller.mutateAsync(newPreview.url);
        expect(controller.getState().isPending).toBe(true);

        oldest.resolve({ data: makePreview("https://old.example.com") });
        await expect(oldRequest).resolves.toBeNull();
        expect(controller.getState()).toEqual({
            preview: null,
            isPending: true,
            error: null,
        });

        newest.resolve({ data: newPreview });
        await expect(newRequest).resolves.toBe(newPreview);
        expect(controller.getState().isPending).toBe(false);
    });

    it("ne laisse pas une ancienne réponse écraser une URL invalide plus récente", async () => {
        const oldest = createDeferred<PreviewResponse>();
        postMock.mockReturnValueOnce(oldest.promise);
        const controller = createLinkPreviewController();

        const oldRequest = controller.mutateAsync("https://old.example.com");
        await expect(controller.mutateAsync("http://new.example.com")).rejects.toThrow(
            "URL de prévisualisation invalide"
        );
        const currentError = controller.getState().error;

        oldest.resolve({ data: makePreview("https://old.example.com") });
        await expect(oldRequest).resolves.toBeNull();
        expect(controller.getState()).toEqual({
            preview: null,
            isPending: false,
            error: currentError,
        });
        expect(postMock).toHaveBeenCalledTimes(1);
    });

    it("invalide une requête en vol sans publication tardive", async () => {
        const pending = createDeferred<PreviewResponse>();
        postMock.mockReturnValueOnce(pending.promise);
        const controller = createLinkPreviewController();
        const listener = jest.fn();
        controller.subscribe(listener);

        const request = controller.mutateAsync("https://example.com/slow");
        controller.invalidate();
        expect(controller.getState()).toEqual({
            preview: null,
            isPending: false,
            error: null,
        });
        const notificationCount = listener.mock.calls.length;

        pending.resolve({ data: makePreview() });
        await expect(request).resolves.toBeNull();
        expect(listener).toHaveBeenCalledTimes(notificationCount);
        expect(controller.getState().preview).toBeNull();
    });

    it("isole les request-id entre deux instances", async () => {
        const first = createDeferred<PreviewResponse>();
        const second = createDeferred<PreviewResponse>();
        postMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
        const firstController = createLinkPreviewController();
        const secondController = createLinkPreviewController();
        const firstPreview = makePreview("https://first.example.com");

        const firstRequest = firstController.mutateAsync(firstPreview.url);
        const secondRequest = secondController.mutateAsync("https://second.example.com");
        first.resolve({ data: firstPreview });

        await expect(firstRequest).resolves.toBe(firstPreview);
        expect(firstController.getState().preview).toBe(firstPreview);
        expect(secondController.getState().isPending).toBe(true);

        second.resolve({ data: makePreview("https://second.example.com") });
        await secondRequest;
    });
});

describe("usePostLinkPreview", () => {
    it("utilise le contrôleur et expose uniquement l'API limitée", async () => {
        const preview = makePreview();
        postMock.mockResolvedValue({ data: preview });
        let hookResult: ReturnType<typeof usePostLinkPreview> | undefined;
        const CaptureHook = () => {
            hookResult = usePostLinkPreview();
            return null;
        };

        renderToStaticMarkup(createElement(CaptureHook));
        if (!hookResult)
            throw new Error("Le hook n'a pas été rendu");
        const api = hookResult as ReturnType<typeof usePostLinkPreview>;

        expect(Object.keys(api).sort()).toEqual([
            "error",
            "isPending",
            "mutateAsync",
            "preview",
        ]);
        expect(api).toMatchObject({ preview: null, isPending: false, error: null });
        await expect(api.mutateAsync(preview.url)).resolves.toBe(preview);
        expect(postMock).toHaveBeenCalledWith(v3Path("/link-preview"), { url: preview.url });
    });

    it("invalide la requête en vol au démontage réel du hook", async () => {
        const preview = makePreview();
        const pending = createDeferred<PreviewResponse>();
        postMock.mockReturnValueOnce(pending.promise);
        let hookResult: ReturnType<typeof usePostLinkPreview> | undefined;
        let request!: Promise<LinkPreview | null>;
        const CaptureHook = () => {
            hookResult = usePostLinkPreview();
            return null;
        };

        // Jest Expo initialise window après l'environnement de test : jsdom ne peut
        // donc pas être sélectionné par docblock. On l'installe uniquement ici.
        const dom = new JSDOM("<!doctype html><html><body></body></html>", {
            url: "https://localhost",
            pretendToBeVisual: true,
        });
        const globalKeys = [
            "window",
            "document",
            "navigator",
            "Node",
            "Element",
            "HTMLElement",
            "HTMLIFrameElement",
            "SVGElement",
            "MutationObserver",
        ] as const;
        const previousGlobals = globalKeys.map((key) => ({
            key,
            descriptor: Object.getOwnPropertyDescriptor(globalThis, key),
        }));
        for (const key of globalKeys) {
            Object.defineProperty(globalThis, key, {
                configurable: true,
                writable: true,
                value: dom.window[key],
            });
        }

        const container = dom.window.document.createElement("div");
        dom.window.document.body.appendChild(container);
        let root: {
            render: (element: ReactNode) => void;
            unmount: () => void;
        } | undefined;
        let mounted = false;

        try {
            const { createRoot } = jest.requireActual<{
                createRoot: (element: Element) => typeof root;
            }>("react-dom/client");
            root = createRoot(container);
            await act(async () => {
                root?.render(createElement(CaptureHook));
                mounted = true;
            });
            if (!hookResult)
                throw new Error("Le hook n'a pas été rendu");
            const api = hookResult as ReturnType<typeof usePostLinkPreview>;

            await act(async () => {
                request = api.mutateAsync(preview.url);
                await Promise.resolve();
            });
            const pendingApi = hookResult as ReturnType<typeof usePostLinkPreview>;
            expect(pendingApi.isPending).toBe(true);

            await act(async () => {
                root?.unmount();
                mounted = false;
            });
            await act(async () => {
                pending.resolve({ data: preview });
                await expect(request).resolves.toBeNull();
            });
        } finally {
            try {
                if (root && mounted) {
                    await act(async () => {
                        root?.unmount();
                    });
                }
                container.remove();
            } finally {
                for (const { key, descriptor } of previousGlobals) {
                    if (descriptor)
                        Object.defineProperty(globalThis, key, descriptor);
                    else
                        Reflect.deleteProperty(globalThis, key);
                }
                dom.window.close();
            }
        }
    });
});
