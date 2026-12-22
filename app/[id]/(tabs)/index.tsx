import { TripEssentialsCard } from "@/components/affiliate/TripEssentialsCard";
import { TripActionCard } from "@/components/trips/TripActionCard";
import { TripActionsDropdown } from "@/components/trips/TripActionsDropdown";
import { Avatar, AvatarsGroup } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { GlassHeaderBar } from "@/components/ui/GlassHeaderBar";
import { IconSymbol } from "@/components/ui/IconSymbol";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCard } from "@/components/ui/StatCard";
import { useTrip } from "@/context/TripContext";
import { useGetDashboard, useLeaveTrip } from "@/hooks/api/useTrips";
import useI18nTime from "@/hooks/i18n/useI18nTime";
import { useDeleteStorageTrip } from "@/hooks/storage/useStorageTrips";
import dayjs from "@/lib/dayjs-config";
import { countDaysBetween } from "@/lib/utils";
import { ImageBackground } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, RefreshControl, Text, View } from "react-native";
import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";


export default function ItemDetails() {

    const { me, trip } = useTrip();
    const { data: dashboard, refetch, isRefetching } = useGetDashboard(trip?._id, me?._id, !!trip?._id)
    // Narrowing stable pour les closures (params expo-router 58 stricts).
    const nextEvent = dashboard?.events?.nextEvent;
    const deleteTrip = useDeleteStorageTrip();
    const leaveTrip = useLeaveTrip();

    const router = useRouter();

    const { formatRange } = useI18nTime();

    const handleShare = () => {
        router.push({ pathname: "/[id]/share", params: { id: trip._id } })
    }

    const onDelete = async () => {
        // Libérer le siège côté serveur d'abord — le token doit encore vivre dans
        // le storage pour l'interceptor (leave 204 = siège libéré, token mort).
        // En cas d'échec du leave : toast interceptor, storage intact, l'utilisateur
        // reste membre et peut réessayer.
        await leaveTrip.mutateAsync(trip._id);
        await deleteTrip.mutateAsync(trip._id);
        router.dismissAll();
    };

    const otherUsers = me ? trip?.users?.filter(u => u._id !== me._id) || [] : [];
    const displayUsers = otherUsers.slice(0, 5);
    const hasMore = otherUsers.length > 5;
    // Le toggle « Plus » repose sur les lignes réellement rendues (onTextLayout)
    // et non sur une estimation en caractères : une description courte mais
    // multiligne (« A\nB\nC ») dépasse aussi la limite de 2 lignes. Le compte
    // n'est fiable que sur un rendu en entier (avec numberOfLines, il varie
    // selon la plateforme) — d'où le rendu initial non tronqué ci-dessous.
    // La mesure est indexée par le texte : une description modifiée est re-mesurée.
    const DESCRIPTION_COLLAPSED_LINES = 2;
    const [descriptionExpanded, setDescriptionExpanded] = useState(false);
    const [descriptionMeasure, setDescriptionMeasure] = useState<{ text: string; lines: number } | null>(null);
    const description = trip?.description;
    const descriptionLineCount = descriptionMeasure && descriptionMeasure.text === description
        ? descriptionMeasure.lines
        : 0;

    const insets = useSafeAreaInsets();
    const bottomPadding = Platform.OS === 'ios' ? insets.bottom : 0;

    // Header flottant verre : la photo héro transparaît au repos, le verre glisse au scroll.
    const scrollY = useSharedValue(0);
    const scrollHandler = useAnimatedScrollHandler({
        onScroll: (event) => {
            scrollY.value = event.contentOffset.y;
        },
    });

    if (!dashboard)
        return (
            <Animated.ScrollView className="flex-1 bg-mist dark:bg-ink">
                <View className="h-64 bg-gray-300 dark:bg-gray-700" />
                <View className="shadow mx-4 -mt-10 bg-white dark:bg-night rounded-2xl p-2 pb-10">
                    <View className="flex w-40"><Skeleton height={20} /></View>
                </View>
                <View className="mt-10 mx-2 gap-5">
                    <Skeleton height={20} />
                    <Skeleton height={20} />
                </View>
            </Animated.ScrollView>
        );


    const isSingleStop = Number(dashboard?.stops?.count) === 1;
    const hasStops = Number(dashboard?.stops?.count) > 0;

    // Bloc « À prévoir » : il n'a de sens que tant que le voyage n'est pas
    // terminé — une fois rentré, il n'y a plus rien à prévoir et un bloc
    // commercial résiduel coûte plus de confiance qu'il ne rapporte.
    const tripEnd = trip?.endDate ?? trip?.startDate;
    const showEssentials = !tripEnd || !dayjs(tripEnd).isBefore(dayjs(), "day");

    return (
        <>
        <Animated.ScrollView
            className="flex-1 bg-mist dark:bg-ink"
            onScroll={scrollHandler}
            scrollEventThrottle={16}
            contentContainerStyle={{ paddingBottom: bottomPadding }}
            refreshControl={
                <RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />
            }
        >
            <View className="h-64 w-full">
                {trip?.image ? (
                    <ImageBackground
                        source={trip.image}
                        style={{
                            height: "100%",
                            width: "100%",
                        }}
                        contentFit="cover"
                    />
                ) : (
                    <LinearGradient
                        colors={["#16265C", "#101736"]}
                        style={{
                            height: "100%",
                            width: "100%",
                        }}
                    />
                )}
            </View>
            <View className="shadow-md mx-4 -mt-10 mb-5 px-2 pt-4 rounded-2xl gap-5 bg-white dark:bg-night border border-mist dark:border-white/10 flex" >
                <View className="gap-1">
                    <Text className="text-4xl font-bold text-night dark:text-white" numberOfLines={2}>
                        {trip?.name}
                    </Text>
                    <Button className=""
                        onPress={() =>
                            router.push({
                                pathname: "/[id]/attendees",
                                params: { id: trip._id }
                            })
                        }>
                        <View className="flex-row items-center gap-2 flex-1">
                            <View className="gap-1 flex-1 min-w-0 items-start">
                                <AvatarsGroup
                                    maxLength={5}
                                    size2="sm"
                                    avatars={otherUsers.map(u => ({
                                        avatar: u?.avatar,
                                        alt: u?.name?.charAt(0)
                                    }))}
                                />
                                <Text numberOfLines={1} ellipsizeMode="tail" className="text-night dark:text-white text-sm">
                                    {otherUsers.length > 0
                                        ? `Avec ${displayUsers.map(u => u.name).join(", ")}${hasMore ? "..." : ""}`
                                        : "Personne d'autre pour le moment"}
                                </Text>
                            </View>
                            <IconSymbol name="chevron.right" size={20} color="#9CA3AF" />
                        </View>
                    </Button>
                    {description && (
                        <>
                            <Text
                                numberOfLines={descriptionExpanded || descriptionLineCount === 0 ? undefined : DESCRIPTION_COLLAPSED_LINES}
                                ellipsizeMode="tail"
                                className="text-gray-600 dark:text-gray-300 text-sm mt-2"
                                onTextLayout={(e) => {
                                    // Ne mesurer que lorsque le texte est rendu en entier.
                                    if (descriptionExpanded || descriptionLineCount === 0)
                                        setDescriptionMeasure({ text: description, lines: e.nativeEvent.lines.length });
                                }}
                            >
                                {description}
                            </Text>
                            {descriptionLineCount > DESCRIPTION_COLLAPSED_LINES && (
                                <Pressable onPress={() => setDescriptionExpanded(!descriptionExpanded)}>
                                    <Text className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                                        {descriptionExpanded ? "Moins" : "Plus"}
                                    </Text>
                                </Pressable>
                            )}
                        </>
                    )}
                </View>
                <View className="flex my-5 gap-3">
                    <TripActionCard
                        icon={{
                            name: "calendar"
                        }}
                        title={trip?.startDate ? formatRange(trip?.startDate, trip?.endDate, { compactWeekday: true, compactMonth: true }) : "Choisir des dates"}
                        capitalizeTitle
                        subtitle={trip?.startDate && `${countDaysBetween(dayjs(trip?.startDate), dayjs(trip?.endDate))} jours`}
                        onPress={() => router.push({
                            pathname: "/[id]/dates",
                            params: {
                                id: trip._id
                            }
                        })}
                    />

                    <TripActionCard
                        icon={{
                            name: "map"
                        }}
                        title={Number(trip?.stops?.length) > 0 ? `${Number(trip.stops?.length) > 1 ? `Voir les ${trip.stops?.length} étapes` : "Voir le lieu"}` : "Choisir un lieu"}
                        subtitle={hasStops
                            ? isSingleStop
                                ? dashboard?.stops?.first
                                : `De ${dashboard?.stops?.first} à ${dashboard?.stops?.last}`
                            : ""}
                        onPress={() => router.push({
                            pathname: "/[id]/location",
                            params: {
                                id: trip._id
                            }
                        })}
                    />
                </View>
            </View>
            {nextEvent && (
                <View className="mx-4 mb-5">
                    <Text className="text-lg font-bold mb-2 text-night dark:text-white">Prochain événement</Text>
                    <Button
                        className="flex-row items-center rounded-2xl bg-white dark:bg-night shadow-md p-4 border border-mist dark:border-white/10"
                        onPress={() => router.push({
                            pathname: "/[id]/events/[eventId]",
                            params: {
                                id: trip._id,
                                eventId: nextEvent._id
                            }
                        })}
                    >
                        <View className="flex-row gap-3 items-center flex-1">
                            <IconSymbol name="calendar" size={24} color="#EE8B33" />
                            <View className="flex-1">
                                <Text className="text-lg font-bold text-night dark:text-white" numberOfLines={1}>
                                    {nextEvent.name}
                                </Text>
                                <Text className="text-sm text-gray-500 dark:text-gray-400">
                                    {nextEvent.startDate
                                        ? dayjs(nextEvent.startDate).format("DD MMM YYYY, HH:mm")
                                        : "Date à confirmer"
                                    }
                                    {nextEvent.endDate
                                        ? ` - ${dayjs(nextEvent.endDate).format("HH:mm")}`
                                        : ""
                                    }
                                </Text>
                            </View>
                            <IconSymbol name="chevron.right" size={20} color="#9CA3AF" />
                        </View>
                    </Button>
                </View>
            )}
            <View className="gap-2 mb-5">
                <View className="flex-row gap-3 mx-4">
                    <StatCard
                        icon="cart"
                        count={dashboard?.goods?.total ?? 0}
                        warning={dashboard?.goods?.missing ?? 0}
                        label="Liste de course"
                        color="amber"
                        onPress={() => router.push({
                            pathname: "/[id]/goods",
                            params: { id: trip._id }
                        })}
                    />
                    <StatCard
                        icon="nosign"
                        count={dashboard?.users?.restrictionCount ?? 0}
                        label="Restrictions"
                        color="danger"
                        onPress={() => router.push({
                            pathname: "/[id]/restrictions",
                            params: { id: trip._id }
                        })}
                    />
                </View>
                <View className="flex-row gap-3 mx-4">
                    <StatCard
                        icon="chart.bar.fill"
                        count={dashboard?.polls?.openPollsCount ?? 0}
                        warning={dashboard?.polls?.pendingPollsCount ?? 0}
                        label="Sondages"
                        color="night"
                        onPress={() => router.push({
                            pathname: "/[id]/polls",
                            params: { id: trip._id }
                        })}
                    />
                    <StatCard
                        icon="link"
                        count={dashboard?.links?.linksCount ?? 0}
                        label="Liens utiles"
                        color="amber-deep"
                        onPress={() => router.push({
                            pathname: "/[id]/links",
                            params: { id: trip._id }
                        })}
                    />
                </View>

            </View>

            {showEssentials && <TripEssentialsCard />}

        </Animated.ScrollView>
        <GlassHeaderBar
            scrollY={scrollY}
            title={trip?.name}
            right={
                <>
                    <Pressable onPress={() => router.push({
                        pathname: "/[id]/settings",
                        params: { id: trip._id }
                    })}>
                        <Avatar src={me?.avatar}
                            alt={me?.name?.charAt(0)}
                            size2="sm"
                            badgeContent={0} />
                    </Pressable>
                    <TripActionsDropdown
                        onShare={handleShare}
                        onEdit={() => router.push({
                            pathname: "/[id]/edit-general",
                            params: { id: trip._id }
                        })}
                        onDelete={onDelete}
                        isDeleting={deleteTrip.isPending || leaveTrip.isPending}
                    />
                </>
            } />
        </>
    )

}
