import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { IconSymbol } from "@/components/ui/IconSymbol";
import { Skeleton } from "@/components/ui/Skeleton";
import { UserRestrictionsForm } from "@/components/users/UserRestrictionsForm";
import { useTrip } from "@/context/TripContext";
import { useGetTripUser, useUpdateTripUser } from "@/hooks/api/useTrips";
import { grantConsent, hasValidConsent, revokeConsent } from "@/hooks/storage/useConsent";
import { openLegal } from "@/lib/legal";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Toast } from "toastify-react-native";



export default function TripSettings() {

    const { me, trip } = useTrip();

    const { data: user } = useGetTripUser(trip._id, me?._id);
    const updateTripUser = useUpdateTripUser(trip._id, user?._id);

    const { control, reset, formState: { isDirty }, handleSubmit } = useForm({
        defaultValues: {
            hasHalal: false,
            hasKasher: false,
            hasNoPork: false,
            hasNoAlcohol: false,
            hasVegan: false
        }
    });

    // Consentement art. 9 (partage des restrictions) : lu en synchrone dans
    // MMKV, donc pas de squelette ni de flash avant l'encart d'activation.
    // Demandé ici et pas à l'entrée dans l'app : l'accord est spécifique et
    // éclairé parce qu'il porte sur une fonctionnalité que l'utilisateur a
    // ouverte, pas sur un écran de bienvenue générique.
    const [restrictionsConsent, setRestrictionsConsent] = useState(() => hasValidConsent("restrictions"));
    const [pendingConsent, setPendingConsent] = useState(false);


    useEffect(() => {
        if (!user)
            return;

        reset({
            hasHalal: user.restrictions?.includes("hasHalal"),
            hasKasher: user.restrictions?.includes("hasKasher"),
            hasNoPork: user.restrictions?.includes("hasNoPork"),
            hasNoAlcohol: user.restrictions?.includes("hasNoAlcohol"),
            hasVegan: user.restrictions?.includes("hasVegan"),
        });
    }, [user, reset])


    const onSubmit = async (formData: Record<string, boolean>) => {
        const restrictions = Object.keys(formData).filter(key => formData[key]);
        await updateTripUser.mutateAsync({
            ...user,
             restrictions
        });
        Toast.success("Profil modifié")
    };


    const handleActivateConsent = () => {
        grantConsent("restrictions");
        setPendingConsent(false);
        setRestrictionsConsent(true);
        Toast.success("Partage activé");
    };

    // Retrait du consentement (art. 7(3)) : effacer les restrictions côté
    // serveur AVANT d'oublier l'accord — sinon les données resteraient visibles
    // des autres membres alors que l'accord a disparu.
    const handleRevokeConsent = async () => {
        await updateTripUser.mutateAsync({ ...user, restrictions: [] });
        revokeConsent("restrictions");
        reset({
            hasHalal: false,
            hasKasher: false,
            hasNoPork: false,
            hasNoAlcohol: false,
            hasVegan: false
        });
        setRestrictionsConsent(false);
        Toast.success("Consentement retiré, restrictions effacées");
    };


    if (!user)
        return (
            <View className="flex-1 bg-mist dark:bg-ink px-4 py-4 gap-4">
                <View className="rounded-2xl bg-white dark:bg-night border border-mist dark:border-white/10 p-4 gap-4 items-start">
                    <Skeleton variant="circular" height={40} />
                    <View className="flex-row gap-5 items-center">
                        <View className="w-32">
                            <Skeleton height={5} />
                        </View>
                        <View className="w-20">
                            <Skeleton height={5} />
                        </View>
                    </View>
                </View>
                <View className="rounded-2xl bg-white dark:bg-night border border-mist dark:border-white/10 p-4">
                    <Skeleton height={40} />
                </View>
            </View>)

    return (
        <View className="flex-1 bg-mist dark:bg-ink">
            <Animated.ScrollView contentContainerClassName="px-4 py-4 gap-4">

                {/* Carte profil */}
                <View className="rounded-2xl bg-white dark:bg-night border border-mist dark:border-white/10 p-4 gap-4">
                    <View className="flex-row gap-4 items-center">
                        <Avatar src={user?.avatar} size2="xl" alt={user?.name.charAt(0)} />
                        <Text className="text-3xl font-bold text-night dark:text-white flex-1" numberOfLines={2}>
                            {user?.name}
                        </Text>
                    </View>
                    <View className="flex-row gap-3">
                        <Button
                            size="small"
                            variant="outlined"
                            title="Modifier nom"
                            onPress={() => router.push({ pathname: "/[id]/settings/username", params: { id: trip._id } })}
                        />
                        <Button
                            size="small"
                            variant="outlined"
                            title="Modifier avatar"
                            onPress={() => router.push({ pathname: "/[id]/settings/avatar", params: { id: trip._id } })}
                        />
                    </View>
                </View>

                {/* Restrictions */}
                <View className="rounded-2xl bg-white dark:bg-night border border-mist dark:border-white/10 p-4 gap-4">
                    <View className="gap-1">
                        <Text className="text-xl font-bold text-night dark:text-white">
                            Restrictions
                        </Text>
                        <Text className="text-xs text-night/60 dark:text-white/60">
                            Renseigne tes restrictions alimentaires afin de faciliter l&apos;organisation des repas
                        </Text>
                    </View>

                    {!restrictionsConsent ? (
                        <View className="gap-4">
                            <Text className="text-sm text-night/70 dark:text-white/70">
                                Ces informations sont des données sensibles au sens du RGPD
                                (convictions religieuses ou philosophiques). Elles ne sont
                                collectées qu&apos;avec ton accord, et seront visibles par les
                                autres membres de ce voyage pour organiser les repas.
                            </Text>

                            <Pressable
                                accessibilityRole="link"
                                onPress={() => openLegal("privacy")}
                                className="flex-row items-center gap-2 active:opacity-70"
                            >
                                <IconSymbol name="doc.plaintext" size={16} color="#EE8B33" />
                                <Text className="text-sm font-semibold text-amber-deep dark:text-amber">
                                    Ce que devient cette information
                                </Text>
                            </Pressable>

                            <Pressable
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: pendingConsent }}
                                onPress={() => {
                                    Haptics.selectionAsync();
                                    setPendingConsent(!pendingConsent);
                                }}
                                className="flex-row items-center gap-3 active:opacity-80"
                            >
                                <View className="w-7 h-7">
                                    <Checkbox checked={pendingConsent} />
                                </View>
                                <Text className="flex-1 text-sm text-night dark:text-white">
                                    J&apos;accepte que mes restrictions soient partagées avec les
                                    membres de ce voyage.
                                </Text>
                            </Pressable>

                            <Button
                                variant="contained"
                                title="Activer"
                                disabled={!pendingConsent}
                                onPress={handleActivateConsent}
                            />
                        </View>
                    ) : (
                        <>
                            <UserRestrictionsForm control={control} />

                            {isDirty && (
                                <Animated.View entering={FadeIn}>
                                    <Button
                                        variant="contained"
                                        title="Modifier"
                                        isLoading={updateTripUser.isPending}
                                        onPress={handleSubmit(onSubmit)}
                                    />
                                </Animated.View>
                            )}

                            <Pressable
                                accessibilityRole="button"
                                disabled={updateTripUser.isPending}
                                onPress={handleRevokeConsent}
                                className="active:opacity-70"
                            >
                                <Text className="text-xs text-center text-danger">
                                    Retirer mon consentement et effacer mes restrictions
                                </Text>
                            </Pressable>
                        </>
                    )}
                </View>

            </Animated.ScrollView>
        </View>
    )
}
