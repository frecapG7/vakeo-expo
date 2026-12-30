import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { IconSymbol } from "@/components/ui/IconSymbol";
import { useGlassHeaderOptions } from "@/hooks/styles/useGlassHeaderOptions";
import { Stack, useRouter } from "expo-router";
import { FormProvider, useForm } from "react-hook-form";
import { useColorScheme } from "react-native";

export default function NewTripLayout() {

    const methods = useForm({
        defaultValues: {
            name: "",
            description: "",
            users: [{
                name: "Moi",
            }, {
                name: "",
            }],
            isPrivate: false
        }
    });

    const router = useRouter();
    const glass = useGlassHeaderOptions();
    const isDark = useColorScheme() === "dark";
    const text = isDark ? "#F6F8FD" : "#16265C";

    // Sortie de la première étape (pas d'étape précédente) : retour à l'écran qui
    // a ouvert /new — l'histoire expo-router est unifiée, back dépile le push de
    // /new lui-même. Chute dismissAll si aucun historique (deep link direct),
    // pattern canGoBack de polls/[pollId].
    const exitFromFirstStep = () => router.canGoBack()
        ? router.back()
        : router.dismissAll();

    return (
        <FormProvider {...methods}>
            <Stack screenOptions={{
                headerShown: true,
                ...glass,
                // Titre natif sur une seule ligne, commun aux deux étapes. Il était porté
                // par un headerTitle custom de deux lignes (titre + sous-titre d'étape) :
                // react-native-screens le pose en navitem.titleView, une vue dont la hauteur
                // vient du layout React alors que la barre a une hauteur fixe — les deux
                // lignes débordaient donc sur le corps sur iOS. Le sous-titre d'étape est
                // descendu dans le corps de chaque écran, l'avancement reste sur le Chip.
                title: "Nouvelle escapade",
                headerTitleAlign: "center",
                // La croix quitte le formulaire depuis n'importe quelle étape :
                // back() depuis l'étape 2 ne dépilerait que le push interne et
                // ramènerait à l'étape précédente — c'est le rôle du headerLeft.
                headerRight: () => (
                    <Button onPress={() => router.dismissAll()}>
                        <IconSymbol name="xmark" color={text} size={24} />
                    </Button>
                )
            }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="setup-general"
                    options={{
                        headerLeft: () => (
                            <Button className="min-w-11 min-h-11" onPress={exitFromFirstStep}>
                                <IconSymbol name="arrow.left" color="gray" />
                                <Chip text="1 sur 2" size="small" onPress={exitFromFirstStep} />
                            </Button>
                        ),
                    }}
                />
                <Stack.Screen name="setup-users"
                    options={{
                        headerLeft: () => (
                            <Button className="min-w-11 min-h-11" onPress={() => router.dismissTo({
                                pathname: "/new/setup-general"
                            })}>
                                <IconSymbol name="arrow.left" color="gray" />
                                <Chip text="2 sur 2" size="small" onPress={() => router.dismissTo({
                                    pathname: "/new/setup-general"
                                })} />
                            </Button>
                        ),
                    }} />
            </Stack>
        </FormProvider>
    )
}
