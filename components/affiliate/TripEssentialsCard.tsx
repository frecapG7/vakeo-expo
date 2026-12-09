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
 * Pas de badge par ligne : le bloc entier est commercial, donc une mention
 * unique en pied satisfait la transparence sans coller une étiquette sur
 * chaque ligne. Ouvrir `merchant.url` en direct ne perd rien — c'est le
 * résolveur qui ajoute le tracking, et il est fail-open.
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
        <View className="mx-4 mt-5">
            <Text className="text-lg font-bold mb-2 text-night dark:text-white">
                À prévoir
            </Text>
            <View className="rounded-2xl bg-white dark:bg-night border border-mist dark:border-white/10 overflow-hidden">
                {AFFILIATE_MERCHANTS.map((merchant, index) => (
                    <Pressable
                        key={merchant.domain}
                        onPress={() => open(merchantTrackedUrl(merchant, "dashboard"))}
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
            <Text className="text-xs text-night/40 dark:text-white/40 mt-2">
                Certains liens de ce bloc sont des liens partenaires.
            </Text>
        </View>
    );
};
