import { TripUsersForm } from "@/components/trips/TripUsersForm";
import { ConsentNotice } from "@/components/consent/ConsentNotice";
import { Button } from "@/components/ui/Button";
import { Screen } from "@/components/ui/Screen";
import styles from "@/constants/Styles";
import { usePostTrip } from "@/hooks/api/useTrips";
import { grantConsent, getConsentPayload, hasValidConsent } from "@/hooks/storage/useConsent";
import { useAddStorageTrip } from "@/hooks/storage/useStorageTrips";
import { Trip } from "@/types/models";
import { useRouter } from "expo-router";
import { useFormContext } from "react-hook-form";
import { KeyboardAvoidingView, Text, View } from "react-native";
import Animated from "react-native-reanimated";


export default function NewTripUsers() {


    const { control, handleSubmit } = useFormContext<Trip>();

    const addStorageTrip = useAddStorageTrip();
    const postTrip = usePostTrip();

    const router = useRouter();

    const onSubmit = async (data: any) => {
        // Acceptation des CGU/PC : enregistrée au moment où le siège se crée,
        // pas au lancement de l'app (cf. components/consent/ConsentNotice).
        // `hasValidConsent` évite d'écraser la date de la première acceptation.
        if (!hasValidConsent("cgu"))
            grantConsent("cgu");

        // L'accord part dans l'écriture qui crée le siège du créateur, pas dans une
        // seconde requête : le back le refuse sur une entrée de `users` (400), et un
        // siège ne doit jamais exister sans l'accord que son titulaire vient de donner.
        const result = await postTrip.mutateAsync({
            ...data,
            consent: getConsentPayload("cgu")
        });
        // v3 : stockage lean — encodedId + credentials du créateur.
        // name/image ne sont plus stockés : l'affichage vit sur l'hydrate batch (POST /v3/trips/batch).
        await addStorageTrip.mutateAsync({
            _id: result.encodedId,
            user: result.credentials._id,
            token: result.credentials.token
        });
        router.dismissTo({
            pathname: "/[id]/(tabs)",
            params: {
                id: result.encodedId
            }
        })
    };



    return (
        <Screen style={styles.container}>
            <KeyboardAvoidingView behavior="padding"
                keyboardVerticalOffset={64}
                style={styles.container}>
                <Animated.ScrollView className="flex-1 my-5">
                    <View className="m-2">
                        <Text className="text-h1 text-night dark:text-white">
                            Choisis comment partager avec tes amis
                        </Text>
                        <Text className="text-sm text-night/70 dark:text-white/60">
                            Décide de comment tes amis peuvent accéder à ton projet.
                        </Text>

                    </View>
                    <View className="m-5">
                        <TripUsersForm control={control} selected={0} />
                    </View>

                    <View className="gap-3">
                        <Button variant="contained"
                            title="Suivant"
                            onPress={handleSubmit(onSubmit)}
                            isLoading={postTrip.isPending}>
                        </Button>
                        <ConsentNotice />
                    </View>
                </Animated.ScrollView>

            </KeyboardAvoidingView>
        </Screen>
    )
}
