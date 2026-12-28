import { describe, expect, it } from "@jest/globals";
import { buildAwinUrl } from "./awin";
import { isFormLinkValueValid } from "./formLink";
import { isValidLinkPreviewInput } from "./linkPreview";

// Aucun renderer React Native n'est disponible : ce test exerce la règle pure
// appelée par les rules React Hook Form et par l'état visuel de FormLink.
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
        const deepLinkPattern = /^olyne:\/\/token\/[A-Za-z0-9_.-]+\/?$/;

        expect(isFormLinkValueValid("olyne://token/abc.DEF-123", deepLinkPattern)).toBe(true);
        expect(isFormLinkValueValid("https://example.com/token/abc", deepLinkPattern)).toBe(false);
    });
});
