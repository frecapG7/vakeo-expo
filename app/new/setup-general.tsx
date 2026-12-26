import { TripInfoForm } from "@/components/trips/TripInfoForm";
import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { useKeyboardOffset } from "@/hooks/styles/useKeyboardOffset";
import { Trip } from "@/types/models";
import { useRouter } from "expo-router";
import { useRef, type ComponentRef } from "react";
import { useFormContext } from "react-hook-form";
import { View, Text, KeyboardAvoidingView } from "react-native";
import Animated from "react-native-reanimated";


export default function NewTripGeneral() {

    const { control, trigger } = useFormContext<Trip>();

    const router = useRouter();
    // Conteneur mesuré : sa position absolue est le décalage à donner au clavier.
    const containerRef = useRef<ComponentRef<typeof View>>(null);
    const keyboard = useKeyboardOffset(containerRef);

    return (
        <Screen className="flex-1 bg-mist dark:bg-ink">
            <View ref={containerRef}
                onLayout={keyboard.onLayout}
                className="flex-1">
                <KeyboardAvoidingView behavior="padding"
                    keyboardVerticalOffset={keyboard.offset}
                    className="flex-1">
                    <Animated.ScrollView className="flex-1"
                        contentInsetAdjustmentBehavior="automatic"
                        contentContainerStyle={{ gap: 24, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24 }}
                        keyboardShouldPersistTaps="handled">
                        <View className="gap-2">
                            <Text className="text-xs font-bold uppercase tracking-widest text-night/50 dark:text-white/50">
                                Informations générales
                            </Text>
                            <Text className="text-h1 text-night dark:text-white">
                                Donne un nom à ton escapade
                            </Text>
                            <Text className="text-sm text-night/70 dark:text-white/60">
                                Indique un nom d&apos;escapade qui décrit ce que tu as en tête.
                                Tu peux également ajouter une description et personnaliser le thème.
                            </Text>
                        </View>

                        <TripInfoForm control={control} />
                    </Animated.ScrollView>

                    {/* CTA hors du scroll : les neuf vignettes de thème allongent la page,
                        le bouton reste atteignable sans défiler jusqu'en bas. Le clavier
                        pousse l'ensemble, le footer étant dans le KeyboardAvoidingView. */}
                    <View className="border-t border-night/10 dark:border-white/10 px-5 pt-3 pb-4">
                        <Button variant="contained"
                            size="medium"
                            title="Continuer"
                            onPress={async () => {
                                const valid = await trigger(["name", "description", "image"]);
                                if (valid)
                                    router.push({
                                        pathname: "/new/setup-users"
                                    })
                            }}>
                        </Button>
                    </View>
                </KeyboardAvoidingView>
            </View>
        </Screen>
    )
}
