import { openLegal } from "@/lib/legal";
import { Text } from "react-native";

/**
 * Mention d'acceptation des CGU / politique de confidentialité.
 *
 * Pas de case à cocher : la base légale des CGU est contractuelle, la poursuite
 * du parcours vaut acceptation, et la date reste enregistrée par le flow qui
 * affiche la mention (`grantConsent`, cf. création et join).
 *
 * Pas de porte au lancement non plus : un mur devant une home vide fait fuir,
 * et aucune donnée n'est collectée avant qu'un siège n'existe. Posée ici, la
 * mention arrive au moment où l'utilisateur s'engage vraiment.
 *
 * Le consentement art. 9 (restrictions alimentaires) reste une case à cocher
 * dans les settings : lui seul exige un accord explicite et spécifique.
 */
export const ConsentNotice = () => (
    <Text className="text-xs text-center text-night/50 dark:text-white/50">
        En continuant, tu acceptes les{" "}
        <Text
            className="font-semibold text-amber-deep dark:text-amber"
            onPress={() => openLegal("cgu")}
            accessibilityRole="link"
        >
            conditions générales d&apos;utilisation
        </Text>
        {" "}et la{" "}
        <Text
            className="font-semibold text-amber-deep dark:text-amber"
            onPress={() => openLegal("privacy")}
            accessibilityRole="link"
        >
            politique de confidentialité
        </Text>
        .
    </Text>
);
