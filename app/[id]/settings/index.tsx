import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { IconSymbol } from "@/components/ui/IconSymbol";
import { Skeleton } from "@/components/ui/Skeleton";
import { UserRestrictionsForm } from "@/components/users/UserRestrictionsForm";
import { useTrip } from "@/context/TripContext";
import { useGetTripUser, useUpdateTripUser } from "@/hooks/api/useTrips";
import { getConsent, getConsentPayload, grantConsent, hasValidConsent, isConsentGranted, revokeConsent } from "@/hooks/storage/useConsent";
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
    const [pendingConsent, setPendingConsent] = useState(false);

    // Deux sources, dérivées à chaque rendu : le siège, qui fait foi, et le cache
    // local qui couvre le cas courant. Rien à synchroniser — les deux écritures
    // passent par les handlers ci-dessous et font transitionner l'état de la
    // mutation React Query, donc la lecture MMKV n'est jamais périmée. Le siège
    // rattrape une réinstallation, qui vide MMKV, et un changement d'appareil.
    // Aucun flash possible : l'écran rend le squelette tant que `user` n'est pas
    // résolu, donc cet encart n'est jamais monté avant que la donnée soit là.
    const restrictionsConsent = isConsentGranted("restrictions", user?.consent)
        || hasValidConsent("restrictions");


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
            restrictions,
            // Rejeu de l'accord déjà donné (no-op côté back) : un siège dont le
            // record a été effacé par un leave se réaligne à la première mise à
            // jour, sans redemander l'accord à l'utilisateur.
            consent: getConsentPayload("restrictions")
        });
        Toast.success("Profil modifié")
    };


    const handleActivateConsent = async () => {
        const record = grantConsent("restrictions");
        try {
            // L'accord part dans la même écriture que le siège : si la charge utile
            // est refusée, le back rejette avant toute mutation.
            await updateTripUser.mutateAsync({ ...user, consent: { restrictions: record } });
        } catch (err) {
            // L'accord n'a pas atteint le siège : on ne garde pas un consentement
            // local que le serveur ignore, sinon la carte disparaîtrait au prochain
            // montage sans que rien n'ait été déclaré. Le toast vient de l'interceptor.
            revokeConsent("restrictions");
            console.error("Consentement restrictions : échec de l'enregistrement sur le siège", err);
            return;
        }
        setPendingConsent(false);
        Toast.success("Partage activé");
    };

    // Retrait du consentement (art. 7(3)) : effacer les restrictions côté
    // serveur AVANT d'oublier l'accord — sinon les données resteraient visibles
    // des autres membres alors que l'accord a disparu. Le retrait part avec la
    // version acceptée : sans elle, le back ne peut pas horodater la révocation.
    const handleRevokeConsent = async () => {
        const acceptedVersion = getConsent("restrictions")?.version
            ?? user?.consent?.restrictions?.version;
        await updateTripUser.mutateAsync({
            ...user,
            restrictions: [],
            consent: acceptedVersion
                ? { restrictions: { version: acceptedVersion, revokedAt: new Date().toISOString() } }
                : undefined
        });
        revokeConsent("restrictions");
        reset({
            hasHalal: false,
            hasKasher: false,
            hasNoPork: false,
            hasNoAlcohol: false,
            hasVegan: false
        });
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
