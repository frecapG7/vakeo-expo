import { TripUsersForm } from "@/components/trips/TripUsersForm";
import { Button } from "@/components/ui/Button";
import styles from "@/constants/Styles";
import { useTrip } from "@/context/TripContext";
import { useUpdateTrip } from "@/hooks/api/useTrips";
import { useKeyboardOffset } from "@/hooks/styles/useKeyboardOffset";
import { Trip } from "@/types/models";
import { useRouter } from "expo-router";
import { useEffect, useRef, type ComponentRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { KeyboardAvoidingView, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

export default function EditAttendees() {

    const { me, trip } = useTrip();

    const updateTrip = useUpdateTrip(trip?._id);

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
        await updateTrip.mutateAsync(data);
        router.back();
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
                                isLoading={updateTrip?.isPending}
                                onPress={handleSubmit(onSubmit)} />
                        </Animated.View>
                    </Animated.ScrollView>
                </KeyboardAvoidingView >
            </View>
        </SafeAreaView>
    )
}