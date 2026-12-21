import { IconSymbol, IconSymbolName } from "@/components/ui/IconSymbol";
import { AFFILIATE_MERCHANTS, merchantTrackedUrl } from "@/lib/awin";
import * as Linking from "expo-linking";
import { Pressable, Text, View } from "react-native";

/**
 * Icône par marchand, indexée sur le domaine (clé stable du catalogue).
 * Générique par catégorie : jamais le logo du marchand, c'est ce qui fait
 * basculer un bloc en publicité.
 */
const ICON_BY_DOMAIN: Record<string, IconSymbolName> = {
    "hellosafe.fr": "shield",
    "flixbus.fr": "bus",
    "esimforu.app": "sim",
    "tiqets.com": "ticket",
};

/**
 * Bloc « À prévoir » du dashboard (issue #133).
 *
 * Les liens d'affiliation vivent ici et pas dans l'écran Liens : cet écran-là
 * est curaté par les utilisateurs, une ligne commerciale y serait
 * indistinguable d'un lien d'un ami, et le swipe copier/supprimer n'a pas de
 * sens sur un lien tracké.
 *
 * Le bloc est commercial, donc il doit se lire comme tel **avant** le clic :
 * marqueur « Partenaires » dans l'en-tête, bordure ambre qui le sort du blanc
 * des cartes du voyage, et mention en pied. Pas de badge par ligne — autant
 * d'étiquettes que de lignes se lit comme un bandeau publicitaire, et la ligne
 * elle-même devient moins lisible ; un marqueur unique par bloc dit la même
 * chose plus clairement.
 *
 * La mention de pied est en `night/60`, pas en `/40` : c'est l'information la
 * plus engageante de l'écran, elle ne peut pas être la moins lisible. Les quatre
 * marchands du catalogue portent un `awinmid`, donc **tous** les liens du bloc
 * sont affiliés — « certains liens » sous-déclarait la réalité.
 *
 * Ouvrir `merchant.url` en direct ne perd rien — c'est le résolveur qui ajoute
 * le tracking, et il est fail-open.
 */
export const TripEssentialsCard = () => {

    const open = async (url: string) => {
        try {
            await Linking.openURL(url);
        } catch (error) {
            console.error("Failed to open partner url:", error);
        }
    };

    return (
        <View className="mx-4 mb-5">
            <View className="flex-row items-center justify-between gap-2 mb-2">
                <Text className="text-lg font-bold text-night dark:text-white">
                    À prévoir
                </Text>
                <View className="rounded-full bg-amber/40 dark:bg-amber/25 px-2 py-0.5">
                    <Text className="text-[10px] font-bold uppercase text-night dark:text-amber">
                        Partenaires
                    </Text>
                </View>
            </View>
            <View className="rounded-2xl bg-white dark:bg-night border border-amber/30 dark:border-amber/25 overflow-hidden">
                {AFFILIATE_MERCHANTS.map((merchant, index) => (
                    <Pressable
                        key={merchant.domain}
                        onPress={() => open(merchantTrackedUrl(merchant, "dashboard"))}
                        accessibilityRole="link"
                        accessibilityLabel={`${merchant.label} — ${merchant.tagline}`}
                        accessibilityHint="Ouvre le site partenaire dans le navigateur"
                        className={`flex-row items-center gap-3 p-3 active:bg-mist dark:active:bg-white/5 ${index > 0 ? "border-t border-mist dark:border-white/10" : ""}`}
                    >
                        <View className="bg-amber/30 dark:bg-amber/20 p-2.5 rounded-lg">
                            <IconSymbol name={ICON_BY_DOMAIN[merchant.domain]} size={20} color="#EE8B33" />
                        </View>
                        <View className="flex-1">
                            <Text className="text-base font-medium text-night dark:text-white" numberOfLines={1}>
                                {merchant.label}
                            </Text>
                            <Text className="text-sm text-night/50 dark:text-white/50" numberOfLines={1}>
                                {merchant.tagline}
                            </Text>
                        </View>
                        <IconSymbol name="arrow.up.right" size={16} color="#9CA3AF" />
                    </Pressable>
                ))}
            </View>
            <Text className="text-xs text-night/60 dark:text-white/60 mt-2">
                Liens partenaires : nous percevons une commission sur ces liens, sans surcoût pour toi.
            </Text>
        </View>
    );
};
