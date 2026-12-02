import { parseConsentRecord } from "./consent";

describe("parseConsentRecord", () => {

    it("Should parse a well-formed record", () => {
        const record = parseConsentRecord(JSON.stringify({
            version: "1",
            acceptedAt: "2026-12-01T10:00:00.000Z"
        }));

        expect(record).toEqual({
            version: "1",
            acceptedAt: "2026-12-01T10:00:00.000Z"
        });
    });

    it("Should treat a missing value as absent", () => {
        expect(parseConsentRecord(null)).toBeNull();
        expect(parseConsentRecord(undefined)).toBeNull();
        expect(parseConsentRecord("")).toBeNull();
    });

    it("Should treat unreadable JSON as absent rather than as consent", () => {
        expect(parseConsentRecord("{")).toBeNull();
        expect(parseConsentRecord("not json")).toBeNull();
    });

    it("Should reject parseable JSON that is not a record", () => {
        expect(parseConsentRecord("null")).toBeNull();
        expect(parseConsentRecord("42")).toBeNull();
        expect(parseConsentRecord('"accepted"')).toBeNull();
        expect(parseConsentRecord("[1,2]")).toBeNull();
    });

    it("Should reject a record missing one of the two fields", () => {
        expect(parseConsentRecord(JSON.stringify({ version: "1" }))).toBeNull();
        expect(parseConsentRecord(JSON.stringify({ acceptedAt: "2026-12-01T10:00:00.000Z" }))).toBeNull();
    });

    it("Should reject a record with a non-string version", () => {
        expect(parseConsentRecord(JSON.stringify({ version: 1, acceptedAt: "2026-12-01T10:00:00.000Z" }))).toBeNull();
    });
});
