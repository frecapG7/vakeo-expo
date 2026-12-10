
export const translateRestriction = (restriction: string): string => {

    switch (restriction) {
        case 'hasHalal':
            return "Halal";
        case 'hasKasher':
            return "Kasher";
        case "hasNoAlcohol":
            return "sans alcool";
        case "hasNoPork":
            return "sans porc"
        case "hasVegan":
            return "vegan"
        case "hasVegetarian":
            return "végétarien"
        case "hasNoGluten":
            return "sans gluten"
        case "hasNoLactose":
            return "sans lactose"
        case "hasNoNuts":
            return "sans fruits à coque"
        default:
            return restriction
    }
}

/**
 * Source unique des restrictions proposées à l'utilisateur, dans l'ordre de la
 * grille du formulaire (3 colonnes : 9 clés = un 3×3 plein).
 *
 * Une clé n'existe vraiment que si elle est déclarée ici **et** dans
 * `translateRestriction` **et** dans `RestrictionIcon`. Le back stocke de simples
 * chaînes et accepte n'importe quoi, donc l'oubli ne casse rien : il dégrade —
 * `[id]/restrictions` agrège par clé et afficherait le nom technique avec un
 * « ❓ » à la place de l'emoji.
 */
export const RESTRICTIONS = [
    "hasHalal",
    "hasKasher",
    "hasNoPork",
    "hasNoAlcohol",
    "hasVegan",
    "hasVegetarian",
    "hasNoGluten",
    "hasNoLactose",
    "hasNoNuts",
] as const;

/**
 * Forme attendue par react-hook-form : une case par restriction, cochée d'après
 * le siège. Dérivée de `RESTRICTIONS` pour qu'ajouter une clé n'oblige pas à la
 * répéter dans les trois `reset` de l'écran settings — un oubli y laisserait une
 * tuile fausse sans que rien ne le signale.
 */
export const restrictionsToFormValues = (restrictions?: string[]): Record<string, boolean> =>
    Object.fromEntries(
        RESTRICTIONS.map(key => [key, restrictions?.includes(key) ?? false])
    );
