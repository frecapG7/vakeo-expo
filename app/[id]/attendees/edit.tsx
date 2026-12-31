import { TripUsersForm } from "@/components/trips/TripUsersForm";
import { Button } from "@/components/ui/Button";
import styles from "@/constants/Styles";
import { useTrip } from "@/context/TripContext";
import { useCreateTripUser, useUpdateTrip } from "@/hooks/api/useTrips";
import { useKeyboardOffset } from "@/hooks/styles/useKeyboardOffset";
import { Trip } from "@/types/models";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useRef, type ComponentRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { KeyboardAvoidingView, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Toast } from "toastify-react-native";

export default function EditAttendees() {

    const { me, trip } = useTrip();

    const updateTrip = useUpdateTrip(trip?._id);
    const createTripUser = useCreateTripUser(trip?._id ?? "");
    const queryClient = useQueryClient();

    const { control,
        handleSubmit,
        reset } = useForm<Trip>();

    useEffect(() => {
        reset(trip);
    }, [trip, reset]);

    const users = useWatch({
        control,
        name: "users"
    });
    const selected = me ? users?.map(u => u?._id).indexOf(me?._id) : -1;


    const router = useRouter();
    // Conteneur mesuré : sa position absolue est le décalage à donner au clavier.
    const containerRef = useRef<ComponentRef<typeof View>>(null);
    const keyboard = useKeyboardOffset(containerRef);
    const onSubmit = async (data: Trip) => {
        if (!trip) return;

        const users = data.users.map(user => ({ ...user }));
        const newUsers = users.some(user => !user._id);
        if (trip.isPrivate && newUsers) {
            Toast.error("Un voyage privé ne permet pas de créer de nouveaux profils. Retire les nouvelles lignes, enregistre-le en mode ouvert, puis ajoute-les.");
            return;
        }

        try {
            for (let index = 0; index < users.length; index++) {
                if (users[index]._id) continue;

                users[index] = await createTripUser.mutateAsync({ name: users[index].name });
                reset({ ...data, users: [...users] });
            }

            if (data.isPrivate !== trip.isPrivate) {
                await updateTrip.mutateAsync({ ...trip, users, isPrivate: data.isPrivate });
            } else if (newUsers) {
                await queryClient.invalidateQueries({ queryKey: ["trips", trip._id] });
            }

            router.back();
        } catch (error) {
            reset({ ...data, users });
            throw error;
        }
    }

    return (
        <SafeAreaView edges={["bottom"]} style={{ flex: 1 }}>
            <View ref={containerRef}
                onLayout={keyboard.onLayout}
                className="flex-1">
                <KeyboardAvoidingView
                    style={styles.container}
                    behavior="padding"
                    keyboardVerticalOffset={keyboard.offset}>
                    <Animated.ScrollView className="" contentInsetAdjustmentBehavior="automatic">
                        <View className="mx-2">
                            <TripUsersForm control={control} selected={selected} />
                        </View>
                        <Animated.View
                            entering={ZoomIn}
                            className="m-5 mt-auto">
                            <Button
                                variant="contained"
                                size="medium"
                                title="Modifier"
                                isLoading={updateTrip.isPending || createTripUser.isPending}
                                onPress={handleSubmit(onSubmit)} />
                        </Animated.View>
                    </Animated.ScrollView>
                </KeyboardAvoidingView >
            </View>
        </SafeAreaView>
    )
}