const PRACTICAL_PUBLISHER_ID = "2667070";

/**
 * Le publisher ID est lu au chargement du module (inliné au build par Expo) :
 * chaque cas qui dépend de l'environnement recharge le module.
 */
const loadAwin = (publisherId) => {
    jest.resetModules();
    if (publisherId === undefined)
        delete process.env.EXPO_PUBLIC_AWIN_PUBLISHER_ID;
    else
        process.env.EXPO_PUBLIC_AWIN_PUBLISHER_ID = publisherId;
    return require("./awin");
};

/** Extrait `ued` du lien tracké, tel qu'Awin le redécodera. */
const readDestination = (trackedUrl) => {
    const match = trackedUrl.match(/[?&]ued=([^&]*)/);
    return match ? decodeURIComponent(match[1]) : "";
};

describe("Validate buildAwinUrl", () => {

    const { buildAwinUrl } = loadAwin(PRACTICAL_PUBLISHER_ID);

    it("Should build a cread.php link with every tracking parameter", () => {
        const result = buildAwinUrl({
            url: "https://www.tiqets.com/en/colosseum",
            advertiserId: "7437",
            publisherId: PRACTICAL_PUBLISHER_ID,
            clickRef: "dashboard",
        });

        expect(result.startsWith("https://www.awin1.com/cread.php?")).toBe(true);
        expect(result).toContain("awinmid=7437");
        expect(result).toContain(`awinaffid=${PRACTICAL_PUBLISHER_ID}`);
        expect(result).toContain("clickref=dashboard");
        expect(readDestination(result)).toBe("https://www.tiqets.com/en/colosseum");
    });

    it("Should omit clickref when no surface is given", () => {
        const result = buildAwinUrl({
            url: "https://www.tiqets.com",
            advertiserId: "7437",
            publisherId: PRACTICAL_PUBLISHER_ID,
        });

        expect(result).not.toContain("clickref");
    });

    it("Should encode the destination exactly once, query string and fragment included", () => {
        const destination = "https://www.tiqets.com/x?utm_source=app&utm_medium=link#top";
        const result = buildAwinUrl({
            url: destination,
            advertiserId: "7437",
            publisherId: PRACTICAL_PUBLISHER_ID,
        });

        // Un double encodage laisserait des %25 dans `ued`.
        expect(result).not.toContain("%25");
        expect(readDestination(result)).toBe(destination);
    });

    it("Should encode spaces as %20, never as + (React Native URLSearchParams replaces them)", () => {
        const destination = "https://www.tiqets.com/a b";
        const result = buildAwinUrl({
            url: destination,
            advertiserId: "7437",
            publisherId: PRACTICAL_PUBLISHER_ID,
        });

        expect(result).toContain("%20");
        expect(result).not.toContain("+");
        expect(readDestination(result)).toBe(destination);
    });

    it("Should survive accented characters and existing percent signs", () => {
        const destination = "https://hellosafe.fr/assurance-voyage?question=année&remise=100%";
        const result = buildAwinUrl({
            url: destination,
            advertiserId: "128757",
            publisherId: PRACTICAL_PUBLISHER_ID,
        });

        expect(readDestination(result)).toBe(destination);
    });

    it("Should keep the destination intact when it already carries an equal sign and hash", () => {
        const destination = "https://www.flixbus.fr/bus/paris?departure=2026-12-24#horaires";
        const result = buildAwinUrl({
            url: destination,
            advertiserId: "110874",
            publisherId: PRACTICAL_PUBLISHER_ID,
        });

        expect(readDestination(result)).toBe(destination);
        expect(result).toContain("awinmid=110874");
    });
});

describe("Validate resolveAffiliateUrl", () => {

    const { resolveAffiliateUrl } = loadAwin(PRACTICAL_PUBLISHER_ID);

    it("Should track a known advertiser and tag the surface as clickref", () => {
        const result = resolveAffiliateUrl("https://www.tiqets.com/en/about", "dashboard");

        expect(result).toContain("awinmid=7437");
        expect(result).toContain(`awinaffid=${PRACTICAL_PUBLISHER_ID}`);
        expect(result).toContain("clickref=dashboard");
        expect(readDestination(result)).toBe("https://www.tiqets.com/en/about");
    });

    it("Should match the advertiser despite www and subdomains", () => {
        expect(resolveAffiliateUrl("https://tiqets.com", "dashboard")).toContain("awinmid=7437");
        expect(resolveAffiliateUrl("https://www.tiqets.com", "dashboard")).toContain("awinmid=7437");
        expect(resolveAffiliateUrl("https://blog.tiqets.com/x", "dashboard")).toContain("awinmid=7437");
        expect(resolveAffiliateUrl("https://WWW.TIQETS.COM", "dashboard")).toContain("awinmid=7437");
    });

    it("Should track a plain http destination", () => {
        expect(resolveAffiliateUrl("http://www.tiqets.com", "dashboard")).toContain("awinmid=7437");
    });

    it("Should leave an unknown advertiser untouched", () => {
        const url = "https://www.booking.com/hotel/fr/paris.html";
        expect(resolveAffiliateUrl(url, "links")).toBe(url);
    });

    it("Should not match a domain that merely contains the advertiser name", () => {
        const lookalike = "https://notflixbus.fr/bus";
        const suffix = "https://tiqets.com.evil.com/x";
        expect(resolveAffiliateUrl(lookalike, "links")).toBe(lookalike);
        expect(resolveAffiliateUrl(suffix, "links")).toBe(suffix);
    });

    it("Should leave non-web schemes untouched", () => {
        const geo = "geo:48.8584,2.2945?q=Tour%20Eiffel";
        const mail = "mailto:contact@tiqets.com";
        expect(resolveAffiliateUrl(geo, "links")).toBe(geo);
        expect(resolveAffiliateUrl(mail, "links")).toBe(mail);
    });

    it("Should fail open on a malformed url", () => {
        expect(resolveAffiliateUrl("not a url", "links")).toBe("not a url");
        expect(resolveAffiliateUrl("", "links")).toBe("");
    });

    it("Should never fail open on a trackable url without surface", () => {
        const result = resolveAffiliateUrl("https://www.tiqets.com", undefined);
        expect(result).toContain("awinmid=7437");
        expect(result).not.toContain("clickref");
    });
});

describe("Validate resolveAffiliateUrl without publisher configuration", () => {

    it("Should return the canonical url when EXPO_PUBLIC_AWIN_PUBLISHER_ID is missing", () => {
        const { resolveAffiliateUrl } = loadAwin(undefined);
        const url = "https://www.tiqets.com/en/about";
        expect(resolveAffiliateUrl(url, "dashboard")).toBe(url);
    });
});

describe("Validate merchantTrackedUrl", () => {

    const { merchantTrackedUrl, AFFILIATE_MERCHANTS } = loadAwin(PRACTICAL_PUBLISHER_ID);

    it("Should expose one signed merchant per programme", () => {
        expect(AFFILIATE_MERCHANTS.map((merchant) => merchant.awinmid))
            .toEqual(["128757", "110874", "131739", "7437"]);
    });

    it("Should build the tracked url from the catalogue entry", () => {
        const result = merchantTrackedUrl(AFFILIATE_MERCHANTS[3], "dashboard");
        expect(result).toContain("awinmid=7437");
        expect(readDestination(result)).toBe(AFFILIATE_MERCHANTS[3].url);
    });
});

describe("Validate canonicalizeAffiliateUrl", () => {

    const { canonicalizeAffiliateUrl, buildAwinUrl } = loadAwin(PRACTICAL_PUBLISHER_ID);

    const track = (destination) => buildAwinUrl({
        url: destination,
        advertiserId: "7437",
        publisherId: PRACTICAL_PUBLISHER_ID,
        clickRef: "dashboard",
    });

    it("Should round-trip a tracked url back to its canonical destination", () => {
        const destination = "https://www.tiqets.com/en/colosseum?utm_source=app#top";
        expect(canonicalizeAffiliateUrl(track(destination))).toBe(destination);
    });

    it("Should unwrap nested tracked urls down to the final merchant url", () => {
        const destination = "https://www.tiqets.com/en/colosseum";
        expect(canonicalizeAffiliateUrl(track(track(destination)))).toBe(destination);
    });

    it("Should return the same url across repeated calls (idempotent)", () => {
        const destination = "https://www.tiqets.com/en/colosseum?utm_source=app#top";
        const once = canonicalizeAffiliateUrl(track(track(destination)));
        expect(once).toBe(destination);
        expect(canonicalizeAffiliateUrl(once)).toBe(once);
        expect(canonicalizeAffiliateUrl(track(destination))).toBe(destination);
    });

    it("Should fully unwrap a nesting exactly at the cap (MAX_UNWRAP_DEPTH = 5)", () => {
        const destination = "https://www.tiqets.com/en/colosseum";
        let atCap = destination;
        for (let i = 0; i < 5; i++)
            atCap = track(atCap);
        expect(canonicalizeAffiliateUrl(atCap)).toBe(destination);
    });

    it("Should fail closed beyond the cap and stay idempotent on pathological input", () => {
        const destination = "https://www.tiqets.com/en/colosseum";
        let deep = destination;
        for (let i = 0; i < 6; i++)
            deep = track(deep);
        // Au-delà de la borne : fail closed, l'entrée est rendue inchangée…
        expect(canonicalizeAffiliateUrl(deep)).toBe(deep);
        // …et la canonisation reste idempotente (f(f(x)) === f(x)).
        expect(canonicalizeAffiliateUrl(canonicalizeAffiliateUrl(deep))).toBe(deep);
    });

    it("Should stop fail-open at a nested awin1.com url without ued", () => {
        const inner = "https://www.awin1.com/cread.php?awinmid=7437";
        expect(canonicalizeAffiliateUrl(track(inner))).toBe(inner);
    });

    it("Should decode exactly once, spaces and percent signs included", () => {
        const destination = "https://hellosafe.fr/assurance voyage?remise=100%";
        expect(canonicalizeAffiliateUrl(track(destination))).toBe(destination);
    });

    it("Should accept the www hostname", () => {
        const tracked = track("https://www.tiqets.com").replace("https://www.awin1.com", "https://awin1.com");
        expect(canonicalizeAffiliateUrl(tracked)).toBe("https://www.tiqets.com");
        expect(canonicalizeAffiliateUrl(track("https://www.tiqets.com"))).toBe("https://www.tiqets.com");
    });

    it("Should leave a canonical url untouched", () => {
        const url = "https://www.booking.com/hotel/fr/paris.html?aid=123";
        expect(canonicalizeAffiliateUrl(url)).toBe(url);
    });

    it("Should leave an awin1.com url without ued untouched", () => {
        const url = "https://www.awin1.com/cread.php?awinmid=7437";
        expect(canonicalizeAffiliateUrl(url)).toBe(url);
    });

    it("Should fail open on a malformed url, non-web scheme or invalid destination", () => {
        expect(canonicalizeAffiliateUrl("not a url")).toBe("not a url");
        expect(canonicalizeAffiliateUrl("")).toBe("");
        expect(canonicalizeAffiliateUrl("mailto:contact@tiqets.com")).toBe("mailto:contact@tiqets.com");
        const badDestination = "https://www.awin1.com/cread.php?ued=not-a-url";
        expect(canonicalizeAffiliateUrl(badDestination)).toBe(badDestination);
        const badEncoding = "https://www.awin1.com/cread.php?ued=%E0%A4%A";
        expect(canonicalizeAffiliateUrl(badEncoding)).toBe(badEncoding);
    });
});
