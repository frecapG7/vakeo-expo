import { TripUsersForm } from "@/components/trips/TripUsersForm";
import { ConsentNotice } from "@/components/consent/ConsentNotice";
import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import { usePostTrip, type PostTripResponse } from "@/hooks/api/useTrips";
import { grantConsent, getConsentPayload, hasValidConsent } from "@/hooks/storage/useConsent";
import { useAddStorageTrip } from "@/hooks/storage/useStorageTrips";
import { useKeyboardOffset } from "@/hooks/styles/useKeyboardOffset";
import { Trip } from "@/types/models";
import { useRouter } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { useFormContext } from "react-hook-form";
import { View, Text, KeyboardAvoidingView } from "react-native";
import Animated from "react-native-reanimated";
import { Toast } from "toastify-react-native";


export default function NewTripUsers() {


    const { control, handleSubmit } = useFormContext<Trip>();

    const addStorageTrip = useAddStorageTrip();
    const postTrip = usePostTrip();

    // Credentials et payload du voyage déjà créé côté serveur : conservés en mémoire
    // pour qu'un retry après échec de l'écriture locale ne rejoue QUE celle-ci —
    // relancer postTrip créerait un doublon serveur. Le payload détecte aussi les
    // modifications du formulaire après la création.
    const [createdTrip, setCreatedTrip] = useState<{ response: PostTripResponse, payload: string } | null>(null);

    const router = useRouter();
    // Conteneur mesuré : sa position absolue est le décalage à donner au clavier.
    const containerRef = useRef<ComponentRef<typeof View>>(null);
    const keyboard = useKeyboardOffset(containerRef);

    const onSubmit = async (data: any) => {
        // Acceptation des CGU/PC : enregistrée au moment où le siège se crée,
        // pas au lancement de l'app (cf. components/consent/ConsentNotice).
        // `hasValidConsent` évite d'écraser la date de la première acceptation.
        if (!hasValidConsent("cgu"))
            grantConsent("cgu");

        // L'accord part dans l'écriture qui crée le siège du créateur, pas dans une
        // seconde requête : le back le refuse sur une entrée de `users` (400), et un
        // siège ne doit jamais exister sans l'accord que son titulaire vient de donner.
        // Le toast d'échec serveur est déjà porté par l'interceptor : on avale
        // l'erreur pour éviter une rejection flottante dans handleSubmit.
        // Si le voyage existe déjà côté serveur (retry après échec de l'écriture
        // locale), on ne rejoue que l'écriture locale avec les credentials conservés
        // en mémoire : relancer postTrip créerait un doublon.
        const payload = JSON.stringify(data) ?? "";
        if (createdTrip && createdTrip.payload !== payload) {
            Toast.error("Le voyage a déjà été créé avec les informations précédentes. Annule tes modifications pour réessayer l'enregistrement.");
            return;
        }

        let result = createdTrip?.response ?? null;
        if (!result) {
            try {
                result = await postTrip.mutateAsync({
                    ...data,
                    consent: getConsentPayload("cgu")
                });
            } catch (err) {
                console.warn("Trip creation: server request failed", err instanceof Error ? err.message : String(err));
                return;
            }
            setCreatedTrip({ response: result, payload });
        }

        // v3 : stockage lean — encodedId + credentials du créateur.
        // name/image ne sont plus stockés : l'affichage vit sur l'hydrate batch (POST /v3/trips/batch).
        // Si l'écriture locale échoue, le voyage existe côté serveur mais ses
        // credentials ne sont persistés nulle part : on le signale explicitement.
        // Le bouton reste actif : le retry ne rejoue que addStorageTrip (ci-dessus),
        // jamais la création serveur.
        try {
            await addStorageTrip.mutateAsync({
                _id: result.encodedId,
                user: result.credentials._id,
                token: result.credentials.token
            });
        } catch (err) {
            console.error("Trip creation: local write failed", err instanceof Error ? err.message : String(err));
            Toast.error("Voyage créé, mais impossible de l'enregistrer sur cet appareil.");
            return;
        }
        router.dismissTo({
            pathname: "/[id]/(tabs)",
            params: {
                id: result.encodedId
            }
        })
    };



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
                                Ajouter des invités
                            </Text>
                            <Text className="text-h1 text-night dark:text-white">
                                Choisis comment partager avec tes amis
                            </Text>
                            <Text className="text-sm text-night/70 dark:text-white/60">
                                Décide de comment tes amis peuvent accéder à ton projet.
                            </Text>
                        </View>

                        <TripUsersForm control={control} selected={0} />
                    </Animated.ScrollView>

                    {/* La mention CGU/PC précède le bouton : c'est l'action annoncée qui
                        vaut acceptation, la placer dessous la faisait lire comme un
                        avertissement postérieur. */}
                    <View className="gap-3 border-t border-night/10 dark:border-white/10 px-5 pt-3 pb-4">
                        <ConsentNotice />
                        <Button variant="contained"
                            title="Créer le voyage"
                            onPress={handleSubmit(onSubmit)}
                            isLoading={postTrip.isPending || addStorageTrip.isPending}>
                        </Button>
                    </View>
                </KeyboardAvoidingView>
            </View>
        </Screen>
    )
}
