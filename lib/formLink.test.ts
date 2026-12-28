import { describe, expect, it } from "@jest/globals";
import { buildAwinUrl } from "./awin";
import {
    findValidFormLink,
    isFormLinkValueValid,
    pasteFormLink,
} from "./formLink";
import { isValidLinkPreviewInput } from "./linkPreview";

const httpsPattern = /^https?:\/\/\S+$/i;
const deepLinkPattern = /^olyne:\/\/token\/[A-Za-z0-9_.-]+\/?$/;

describe("isFormLinkValueValid", () => {
    const restrictiveHttpPattern = /^https?:\/\/[\w.-]+(\/[\w.-]*)?$/;

    it("laisse le validateur canonique accepter un wrapper Awin rejeté par le pattern", () => {
        const tracked = buildAwinUrl({
            url: "https://example.com/destination",
            advertiserId: "7437",
            publisherId: "2667070",
        });

        expect(restrictiveHttpPattern.test(tracked)).toBe(false);
        expect(isValidLinkPreviewInput(tracked)).toBe(true);
        expect(isFormLinkValueValid(tracked, restrictiveHttpPattern, isValidLinkPreviewInput)).toBe(true);
    });

    it("laisse le validateur canonique refuser une URL acceptée par le pattern", () => {
        const insecure = "http://example.com/path";

        expect(restrictiveHttpPattern.test(insecure)).toBe(true);
        expect(isFormLinkValueValid(insecure, restrictiveHttpPattern, isValidLinkPreviewInput)).toBe(false);
    });

    it("conserve le pattern comme règle lorsqu'aucun validateur dédié n'est fourni", () => {
        expect(isFormLinkValueValid("olyne://token/abc.DEF-123", deepLinkPattern)).toBe(true);
        expect(isFormLinkValueValid("https://example.com/token/abc", deepLinkPattern)).toBe(false);
    });
});

describe("findValidFormLink", () => {
    it.each(["https://a", "https://.com"])(
        "refuse le collage exact au hostname mal formé %s",
        (url) => {
            expect(findValidFormLink(url, httpsPattern, isValidLinkPreviewInput)).toBeNull();
        }
    );

    it("refuse une URL extraite au hostname mal formé", () => {
        expect(findValidFormLink(
            "Rejoindre https://.com.",
            httpsPattern,
            isValidLinkPreviewInput
        )).toBeNull();
    });

    it("accepte un sous-domaine HTTPS et nettoie la ponctuation extraite", () => {
        expect(findValidFormLink(
            "Voir https://sub.example.com/path.",
            httpsPattern,
            isValidLinkPreviewInput
        )).toEqual({
            url: "https://sub.example.com/path",
            extracted: true,
        });
    });
});

describe("pasteFormLink", () => {
    it("préserve le succès d'un deep link sans validateur dédié", async () => {
        const changes: string[] = [];
        const pastes: string[] = [];
        const url = "olyne://token/abc.DEF-123";

        const result = await pasteFormLink({
            readClipboard: async () => url,
            onChange: (value) => changes.push(value),
            onPaste: async (value) => {
                pastes.push(value);
                return true;
            },
            pattern: deepLinkPattern,
        });

        expect(result).toEqual({ status: "success", url, extracted: false });
        expect(changes).toEqual([url]);
        expect(pastes).toEqual([url]);
    });

    it("retourne le succès extrait utilisé pour le feedback approprié", async () => {
        const result = await pasteFormLink({
            readClipboard: async () => "Voir https://sub.example.com/path.",
            onChange: () => undefined,
            onPaste: () => true,
            pattern: httpsPattern,
            validate: isValidLinkPreviewInput,
        });

        expect(result).toEqual({
            status: "success",
            url: "https://sub.example.com/path",
            extracted: true,
        });
    });

    it("distingue un échec de preview sans annuler la saisie", async () => {
        const changes: string[] = [];
        const url = "https://sub.example.com/path";

        const result = await pasteFormLink({
            readClipboard: async () => url,
            onChange: (value) => changes.push(value),
            onPaste: async () => false,
            pattern: httpsPattern,
            validate: isValidLinkPreviewInput,
        });

        expect(result).toEqual({ status: "paste-error" });
        expect(changes).toEqual([url]);
    });

    it("intercepte un rejet de onPaste", async () => {
        await expect(pasteFormLink({
            readClipboard: async () => "https://example.com",
            onChange: () => undefined,
            onPaste: () => Promise.reject(new Error("Preview failed")),
            pattern: httpsPattern,
            validate: isValidLinkPreviewInput,
        })).resolves.toEqual({ status: "paste-error" });
    });

    it("intercepte un rejet du presse-papiers sans changer le champ ni appeler onPaste", async () => {
        let calls = 0;

        await expect(pasteFormLink({
            readClipboard: () => Promise.reject(new Error("Clipboard unavailable")),
            onChange: () => { calls += 1; },
            onPaste: () => {
                calls += 1;
                return true;
            },
            pattern: httpsPattern,
        })).resolves.toEqual({ status: "clipboard-error" });
        expect(calls).toBe(0);
    });
});
