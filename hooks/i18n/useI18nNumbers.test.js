
import useI18nNumbers from "./useI18nNumbers";


describe("Validate formatPercent", () => {


    it("Validate null values", async () => {

        const { formatPercent } = useI18nNumbers();
        expect(formatPercent(null)).toContain("0");

    })


    it("Validate  values", async () => {

        const { formatPercent } = useI18nNumbers();

        // L'espace avant % est posé par Intl (insécable) : on assert le
        // contenu chiffré, pas l'espace. NB : 0.153 formate en "15,3 %"
        // (maximumFractionDigits: 2), pas "15 %". Les cas 0 et null
        // tombent sur le fallback "0 %" codé en dur dans useI18nNumbers
        // (garde !value) — hors Intl — mais on garde des assertions
        // uniformes avec les sibling.
        expect(formatPercent(0.25)).toContain("25");
        expect(formatPercent(0.856)).toContain("85,6");
        expect(formatPercent(0.153)).toContain("15,3");
        expect(formatPercent(0)).toContain("0");

    })

});