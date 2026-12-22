import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { IconSymbol } from "@/components/ui/IconSymbol";
import { Screen } from "@/components/ui/Screen";
import { TripContext, TripStatus } from "@/context/TripContext";
import { useGetTrip, useGetTripUser } from "@/hooks/api/useTrips";
import { useDeleteStorageTrip, useGetStorageTrip } from "@/hooks/storage/useStorageTrips";
import { useGlassHeaderOptions } from "@/hooks/styles/useGlassHeaderOptions";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import { Platform, Pressable, Text, View, ActivityIndicator } from "react-native";

export default function TripDetailsLayout() {

    const router = useRouter();
    const { id } = useLocalSearchParams<{ id: string }>();

    const { data: storageTrip } = useGetStorageTrip(id);
    // retry: false — un refus d'accès (403 lecture privée) ne se répare pas en
    // relançant la requête. L'interceptor ne toast pas les 403 GET (état d'accès).
    const { data: trip, error, isLoading, refetch, isRefetching } = useGetTrip(id, true, { retry: false });
    const forbidden = (error as any)?.response?.status === 403;

    const { data: me } = useGetTripUser(id, storageTrip?.user, {
        enabled: !!storageTrip?.user
    });

    const deleteStorageTrip = useDeleteStorageTrip();

    const glass = useGlassHeaderOptions();

    // Tri-state 403 v3 + résolution : le contexte porte le statut de résolution
    // (cf. TripContext). "error" seulement si le trip n'est pas résolu — une
    // erreur de refetch sur des données déjà chargées ne doit pas masquer un
    // trip utilisable.
    const status: TripStatus = forbidden ? "forbidden"
        : isLoading ? "loading"
        : error && !trip ? "error"
        : "ready";
    const contextValue = useMemo(() => ({ me, trip: trip!, status }), [me, trip, status]);

    // Voyage en stockage sans siège : il n'y a plus de chemin de récupération.
    // L'ancien fallback `pick-user` ne pouvait de toute façon pas aboutir sur un
    // voyage privé (403 sans token), et en public il ne restait qu'un cas
    // résiduel de migration v1 → v3, désormais retiré (cf. #142). Sans siège il
    // n'y a ni `me` ni token : aucun écran `[id]/*` ne peut fonctionner.
    const orphanSeat = !!storageTrip && !storageTrip.user;

    if (orphanSeat) {
        return (
            <Screen className="flex-1 bg-mist dark:bg-ink">
                <View className="flex-1 items-center justify-center gap-3 px-6">
                    <View className="w-20 h-20 rounded-full bg-amber/15 justify-center items-center mb-2">
                        <IconSymbol name="person.circle" size={36} color="#EE8B33" />
                    </View>
                    <Text className="text-xl font-bold text-night dark:text-white text-center">
                        Aucun profil
                    </Text>
                    <Text className="text-sm text-night/50 dark:text-white/50 text-center mb-4">
                        Ce voyage n&apos;est relié à aucun profil sur cet appareil. Ouvre le lien de partage de l&apos;organisateur pour reprendre ta place.
                    </Text>
                    <Button
                        title="Retirer ce voyage"
                        variant="contained"
                        className="w-full"
                        isLoading={deleteStorageTrip.isPending}
                        onPress={async () => {
                            await deleteStorageTrip.mutateAsync(String(id));
                            router.dismissAll();
                        }}
                    />
                    <Button
                        title="Retour à l'accueil"
                        variant="outlined"
                        className="w-full"
                        onPress={() => router.dismissAll()}
                    />
                </View>
            </Screen>
        );
    }

    // Lecture privée refusée (403) : écran d'état à la place de la Stack — les
    // écrans [id]/* assument un trip résolu, ils ne doivent pas monter. Même
    // pattern que l'état « Aucun profil » ci-dessus (cercle ambre, charte All In).
    if (forbidden) {
        return (
            <Screen className="flex-1 bg-mist dark:bg-ink">
                <View className="flex-1 items-center justify-center gap-3 px-6">
                    <View className="w-20 h-20 rounded-full bg-amber/15 justify-center items-center mb-2">
                        <IconSymbol name="lock" size={36} color="#EE8B33" />
                    </View>
                    <Text className="text-xl font-bold text-night dark:text-white text-center">
                        Voyage privé
                    </Text>
                    <Text className="text-sm text-night/50 dark:text-white/50 text-center mb-4">
                        Tu n&apos;as pas accès à ce voyage. Demande un lien de partage à l&apos;organisateur pour le rejoindre.
                    </Text>
                    <Button
                        title="Retour à l'accueil"
                        variant="contained"
                        className="w-full"
                        onPress={() => router.dismissAll()}
                    />
                </View>
            </Screen>
        );
    }

    // Chargement initial : ne pas monter la Stack tant que le trip n'est pas
    // résolu — les écrans [id]/* déréférencent trip._id sans garde (#160).
    if (status === "loading") {
        return (
            <Screen className="flex-1 bg-mist dark:bg-ink">
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size={50} />
                </View>
            </Screen>
        );
    }

    // Erreur non-403 (réseau, 5xx…) : état transitoire contrairement au 403, on
    // propose de relancer le GET trip. Ne pas monter la Stack avec un trip
    // undefined — les écrans [id]/* déréférencent trip._id sans garde (#160).
    // Le garde `!trip` couvre aussi tout cas résiduel "ready" sans trip.
    if (status === "error" || !trip) {
        return (
            <Screen className="flex-1 bg-mist dark:bg-ink">
                <View className="flex-1 items-center justify-center gap-3 px-6">
                    <View className="w-20 h-20 rounded-full bg-amber/15 justify-center items-center mb-2">
                        <IconSymbol name="exclamationmark.triangle" size={36} color="#EE8B33" />
                    </View>
                    <Text className="text-xl font-bold text-night dark:text-white text-center">
                        Voyage inaccessible
                    </Text>
                    <Text className="text-sm text-night/50 dark:text-white/50 text-center mb-4">
                        Impossible de charger ce voyage. Vérifie ta connexion puis réessaye.
                    </Text>
                    <Button
                        title="Réessayer"
                        variant="contained"
                        className="w-full"
                        isLoading={isRefetching}
                        onPress={() => refetch()}
                    />
                    <Button
                        title="Retour à l'accueil"
                        variant="outlined"
                        className="w-full"
                        onPress={() => router.dismissAll()}
                    />
                </View>
            </Screen>
        );
    }

    return (
        <TripContext.Provider value={contextValue}>
            <Stack screenOptions={{
                headerShown: true,
                // Pas de headerBackTitle global : iOS affiche par défaut le titre
                // de l'écran précédent (convention native), « Annuler » partout
                // était trompeur sur les retours vers dates/lieu/étapes.
                ...glass
            }}>
                <Stack.Screen name="(tabs)" options={{
                    headerShown: false,
                    title: trip?.name || "",
                }} />
                <Stack.Screen name="edit-general"
                    options={{
                        presentation: "modal",
                        title: "Modifier",
                    }} />

                <Stack.Screen name="dates"
                    options={{
                        title: "Dates du séjour",
                        headerLargeTitleEnabled: true,
                        headerTransparent: Platform.OS === "ios"
                    }} />

                <Stack.Screen name="location"
                    options={{
                        title: "Les étapes",
                        headerLargeTitleEnabled: true,
                        headerTransparent: Platform.OS === "ios"
                    }}
                />

                <Stack.Screen name="share"
                    options={{
                        title: "Partager",
                    }}
                />
                <Stack.Screen name="chat"
                    options={{
                        headerBackTitle: "",
                        title: "Discussion générale",
                        headerRight: () => me && (
                            <Pressable onPress={() => router.navigate('./settings')}>
                                <Avatar
                                    src={me?.avatar}
                                    alt={me?.name?.charAt(0)}
                                    size2="sm"
                                />
                            </Pressable>
                        ),
                    }}
                />
                <Stack.Screen name="report"
                    options={{
                        presentation: "modal",
                        title: "Signaler",
                        animation: "slide_from_bottom",
                        headerLeft: () => <Button onPress={() => router.back()}>
                            <IconSymbol name="xmark" />
                        </Button>
                    }} />
                <Stack.Screen name="restrictions"
                    options={{
                        title: "Restrictions alimentaires",
                        headerShown: false,
                        presentation: "modal"
                    }}
                />
                {/* Nested folders */}
                <Stack.Screen name="attendees"
                    options={{
                        headerShown: false,
                    }}
                />
                <Stack.Screen name="polls"
                    options={{
                        headerShown: false,
                        title: "Sondages",
                    }}
                />
                <Stack.Screen name="goods"
                    options={{
                        headerShown: false,
                        title: "La liste de course",
                    }}
                />
                <Stack.Screen name="links"
                    options={{
                        headerShown: false,
                    }}
                />
                <Stack.Screen name="events"
                    options={{
                        headerShown: false,
                    }}
                />
                <Stack.Screen name="settings"
                    options={{
                        headerShown: false,
                        title: "Mon profil",
                    }}
                />

            </Stack>

        </TripContext.Provider>

    )

}
