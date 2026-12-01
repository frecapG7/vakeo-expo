import { EventIcon } from "@/components/events/EventIcon";
import { Button } from "@/components/ui/Button";
import { IconSymbol } from "@/components/ui/IconSymbol";
import { Skeleton } from "@/components/ui/Skeleton";
import { FloatingAddButton } from "@/components/ui/FloatingAddButton";
import { useTrip } from "@/context/TripContext";
import { useGetEvents } from "@/hooks/api/useEvents";
import { useGetConversations } from "@/hooks/api/useMessages";
import useI18nTime from "@/hooks/i18n/useI18nTime";
import dayjs from "@/lib/dayjs-config";
import { Event, TripUser } from "@/types/models";
import { useGlobalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, SectionList, Text, View } from "react-native";
import Animated from "react-native-reanimated";

const typeFilters: { value: string, label: string }[] = [
    {
        value: "",
        label: "Tous"
    },
    {
        value: "ACTIVITY",
        label: "Activité"
    },
    {
        value: "MEAL",
        label: "Repas"
    },
    {
        value: "RESTAURANT",
        label: "Restaurant"
    },
    {
        value: "SPORT",
        label: "Sport"
    },
    {
        value: "PARTY",
        label: "Soirée"
    },
    {
        value: "TRANSPORT",
        label: "Transport"
    },
    {
        value: "EXCURSION",
        label: "Excursion"
    },
    {
        value: "OTHER",
        label: "Autre"
    }
]

/** Clé de section pour les events sans date (pas d'en-tête de jour rendu). */
const SANS_DATE_KEY = "sans-date";

type DaySection = { key: string, data: Event[] };

/**
 * Regroupe les events par jour, en conservant l'ordre d'apparition.
 * Les events sans startDate forment une section sans en-tête (comportement
 * historique : ils s'affichent sans titre de jour). GroupBy front assumé :
 * l'API pagine en cursor plat, le jour est une notion de vue uniquement.
 */
const toDaySections = (events: Event[]): DaySection[] => {
    const sections: DaySection[] = [];
    const sectionsByKey = new Map<string, DaySection>();
    for (const event of events) {
        const key = event.startDate ? dayjs(event.startDate).format("YYYY-MM-DD") : SANS_DATE_KEY;
        let section = sectionsByKey.get(key);
        if (!section) {
            section = { key, data: [] };
            sectionsByKey.set(key, section);
            sections.push(section);
        }
        section.data.push(event);
    }
    return sections;
};

const EventItem = ({ event, user, onPress, unreadCount = 0 }: { event: Event, user?: TripUser | null, onPress: () => void, unreadCount?: number }) => {
    const isAttendee = useMemo(() => !!user && !!event.attendees?.map(u => u._id).includes(user._id), [user, event]);
    const goodsTotal = event.goodsCount?.total ?? 0;
    const goodsMissing = event.goodsCount?.missing ?? 0;
    const messageCount = event.messageCount ?? 0;

    return (
        <Button
            onPress={onPress}
            className="flex-row items-center rounded-2xl bg-white dark:bg-night shadow-md mx-2 p-3.5 gap-4 border border-mist dark:border-white/10">
            <View className="flex-row gap-2.5 items-center flex-1">
                <EventIcon name={event.type as any} size="sm" />
                <View className="flex-1 gap-1.5 justify-between">
                    <View className="flex-row items-center justify-between">
                        <View className="flex-row items-center gap-2 flex-1">
                            <Text className="text-lg text-night dark:text-white font-bold flex-1"
                                numberOfLines={2}>
                                {event.name}
                            </Text>
                        </View>
                        {isAttendee &&
                            <Animated.View className="flex-row bg-amber/40 rounded-lg items-center px-2 py-1">
                                <IconSymbol name="checkmark" color="#EE8B33" size={14} />
                                <Text className="text-xs font-bold text-night dark:text-amber">Participant</Text>
                            </Animated.View>}
                    </View>
                    {event.details &&
                        <Text className="text-sm italic text-night/50 dark:text-white/50" numberOfLines={2}>
                            {event.details}
                        </Text>}
                    <View className="flex-row items-center justify-between">
                        {event?.startDate
                            ? <View className="flex-row items-center gap-1.5 rounded-full border border-mist dark:border-white/15 px-2.5 py-1">
                                <IconSymbol name="clock" color="#EE8B33" size={13} />
                                <Text className="text-xs font-semibold text-night/60 dark:text-white/60">
                                    {dayjs(event.startDate).format("HH:mm")}
                                    {event.endDate ? `–${dayjs(event.endDate).format("HH:mm")}` : ""}
                                </Text>
                            </View>
                            : <View />}
                        <View className="flex-row items-center gap-4">
                            <View className="flex-row items-center gap-1">
                                <IconSymbol name="person.2.fill" color="#9CA3AF" size={13} />
                                <Text className="text-[13px] font-bold text-night dark:text-white">
                                    {event?.attendees?.length}
                                </Text>
                            </View>
                            {messageCount > 0 &&
                                <View className="flex-row items-center gap-1">
                                    <IconSymbol name="bubble.left.fill" color={unreadCount > 0 ? "#EE8B33" : "#9CA3AF"} size={13} />
                                    <Text className={`text-[13px] font-bold ${unreadCount > 0 ? "text-amber-deep dark:text-amber" : "text-night dark:text-white"}`}>
                                        {unreadCount > 0 ? unreadCount : messageCount}
                                    </Text>
                                </View>}
                            {goodsTotal > 0 &&
                                <View className="flex-row items-center gap-1">
                                    <IconSymbol name="cart" color="#9CA3AF" size={13} />
                                    <Text className={`text-[13px] font-bold ${goodsMissing > 0 ? "text-amber-deep dark:text-amber" : "text-night dark:text-white"}`}>
                                        {goodsMissing > 0 ? `${goodsMissing}/${goodsTotal}` : goodsTotal}
                                    </Text>
                                </View>}
                        </View>
                    </View>
                </View>
            </View>
        </Button>
    )
}

export default function TripPlanning() {

    const { id } = useGlobalSearchParams<{id: string}>();
    const [typeFilter, setTypeFilter] = useState("");
    const [onlyAttendee, setOnlyAttendee] = useState(false);
    const [onlyOwner, setOnlyOwner] = useState(false);


    const router = useRouter();
    const { me, trip } = useTrip();
    const { formatDate } = useI18nTime();

    const { data, hasNextPage, fetchNextPage, isLoading, refetch, isRefetching } = useGetEvents(trip?._id, {
        type: typeFilter,
        ...(onlyAttendee && { attendee: String(me?._id) }),
        ...(onlyOwner && { owner: String(me?._id) }),
    }, {
        enabled: !!trip?._id,
    });

    /** Non-lu par event : une seule requête pour toute la liste, indexée par id d'event. */
    const { data: conversations } = useGetConversations(trip?._id, me?._id);
    const unreadByEvent = useMemo(() => {
        const map = new Map<string, number>();
        for (const conversation of conversations?.conversations ?? []) {
            if (conversation.conversationId && conversation.unreadCount > 0)
                map.set(conversation.conversationId, conversation.unreadCount);
        }
        return map;
    }, [conversations]);

    /** « Aujourd'hui » / « Demain » / « Hier » pour les jours proches, `lun. 12 sept.` sinon. */
    const todayKey = dayjs().format("YYYY-MM-DD");
    const toSectionLabel = (key: string) => {
        if (key === todayKey)
            return "Aujourd'hui";
        if (key === dayjs().add(1, "day").format("YYYY-MM-DD"))
            return "Demain";
        if (key === dayjs().subtract(1, "day").format("YYYY-MM-DD"))
            return "Hier";
        // `T00:00:00` force une date locale : `new Date("2026-09-12")` serait lu en UTC
        // et basculerait sur la veille pour un device à l'ouest de Greenwich.
        return formatDate(`${key}T00:00:00`, { weekday: "short", day: "numeric", month: "short" } as any);
    };

    const events = useMemo(() => data?.pages.flatMap((page) => page?.events), [data?.pages]);
    const sections = useMemo(() => toDaySections(events || []), [events]);

    const hasActiveFilters = !!typeFilter || onlyAttendee || onlyOwner;
    /** `totalResults` porte le total de la requête filtrée, pas seulement les pages chargées. */
    const totalResults = data?.pages?.[0]?.totalResults ?? events?.length ?? 0;
    const resetFilters = () => {
        setTypeFilter("");
        setOnlyAttendee(false);
        setOnlyOwner(false);
    };

    return (
        <Animated.View className="flex-1 bg-mist dark:bg-ink">
            <SectionList
                sections={sections}
                showsVerticalScrollIndicator={false}
                contentInsetAdjustmentBehavior="automatic"
                stickySectionHeadersEnabled
                ListHeaderComponent={
                    <View className="gap-4 my-2">
                        <View className="">
                            <Animated.ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                className="flex-row "
                                contentContainerClassName="gap-3 px-2 my-2">
                                {typeFilters.map(item => (
                                    <Pressable
                                        key={item.value}
                                        className={`h-10 px-4 flex-row items-center gap-2 rounded-full ${typeFilter === item.value ? "bg-amber-deep border border-amber-deep" : "bg-white dark:bg-night border border-mist dark:border-white/15"}`}
                                        onPress={() => setTypeFilter(typeFilter === item?.value ? "" : item.value)}
                                    >
                                        {item.value && <EventIcon name={item.value} size="xs" />}
                                        <Text className={`${typeFilter === item.value ? "font-bold text-night" : "text-night dark:text-white"}`}>
                                            {item.label}
                                        </Text>
                                    </Pressable>
                                ))}
                            </Animated.ScrollView>
                        </View>
                        <View className="flex-row gap-2 px-2">
                            <Pressable
                                onPress={() => setOnlyAttendee(!onlyAttendee)}
                                className={`h-10 px-3 flex-row items-center gap-2 rounded-full border ${onlyAttendee
                                    ? "bg-amber-deep border-amber-deep"
                                    : "bg-white dark:bg-night border-mist dark:border-white/15"
                                    }`}>
                                <IconSymbol name="person.2.fill" color={onlyAttendee ? "#16265C" : "#9CA3AF"} size={13} />
                                <Text className={`text-[13px] ${onlyAttendee ? "font-bold text-night" : "text-night dark:text-white"}`}>
                                    Mes participations
                                </Text>
                            </Pressable>
                            <Pressable
                                onPress={() => setOnlyOwner(!onlyOwner)}
                                className={`h-10 px-3 flex-row items-center gap-2 rounded-full border ${onlyOwner
                                    ? "bg-amber-deep border-amber-deep"
                                    : "bg-white dark:bg-night border-mist dark:border-white/15"
                                    }`}>
                                <IconSymbol name="star.fill" color={onlyOwner ? "#16265C" : "#9CA3AF"} size={13} />
                                <Text className={`text-[13px] ${onlyOwner ? "font-bold text-night" : "text-night dark:text-white"}`}>
                                    J&apos;organise
                                </Text>
                            </Pressable>
                        </View>
                        {hasActiveFilters &&
                            <View className="flex-row items-center justify-between px-3">
                                <Text className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                                    {`${totalResults} activité${totalResults > 1 ? "s" : ""}`}
                                </Text>
                                <Pressable onPress={resetFilters} className="flex-row items-center gap-1">
                                    <IconSymbol name="xmark.circle" color="#EE8B33" size={13} />
                                    <Text className="text-xs font-bold text-amber-deep dark:text-amber">
                                        Réinitialiser
                                    </Text>
                                </Pressable>
                            </View>}
                    </View>
                }
                renderSectionHeader={({ section }) =>
                    section.key === SANS_DATE_KEY ? null : (
                        <View className="bg-mist dark:bg-ink border-b border-amber-deep dark:border-white/20 p-1 mt-6">
                            <Text className={`text-xl font-bold uppercase ${section.key === todayKey
                                ? "text-amber-deep dark:text-amber"
                                : "text-amber-deep dark:text-white"
                                }`}>
                                {toSectionLabel(section.key)}
                            </Text>
                        </View>
                    )
                }
                renderItem={({ item }) =>
                    <View className="pb-2">
                        <EventItem event={item}
                            user={me}
                            unreadCount={unreadByEvent.get(item._id) ?? 0}
                            onPress={() => trip?._id && router.navigate({
                                pathname: "/[id]/events/[eventId]",
                                params: { id: String(id), eventId: item._id }
                            })} />
                    </View>

                }
                keyExtractor={(item) => item?._id}
                ListEmptyComponent={
                    isLoading ?
                        <View className="gap-3 mx-2">
                            <Skeleton height={96} />
                            <Skeleton height={96} />
                        </View>
                        : hasActiveFilters ?
                            <View className="my-5 flex-1 flex-grow justify-center items-center gap-3">
                                <Text className="text-lg text-night dark:text-white text-center">
                                    Aucune activité ne correspond à ces filtres
                                </Text>
                                <Pressable onPress={resetFilters} className="rounded-full bg-amber-deep px-4 py-2">
                                    <Text className="text-sm font-bold text-night">
                                        Réinitialiser les filtres
                                    </Text>
                                </Pressable>
                            </View>
                            :
                            <View className="my-5 flex-1 flex-grow justify-center">
                                <Text className="text-2xl text-night dark:text-white text-center">
                                    Aucune activité
                                </Text>
                            </View>
                }
                onEndReached={() => {
                    if (hasNextPage)
                        fetchNextPage();
                }}
                refreshing={isRefetching}
                onRefresh={refetch}

            />
            {trip?._id && (
                <FloatingAddButton onPress={() => router.push({
                    pathname: "/[id]/events/new",
                    params: {
                        id: String(id)
                    }
                })} />
            )}
        </Animated.View>
    )
}
