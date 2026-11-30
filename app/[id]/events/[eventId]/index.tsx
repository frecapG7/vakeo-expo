import { EventIcon } from "@/components/events/EventIcon";
import { AvatarsGroup } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { IconSymbol } from "@/components/ui/IconSymbol";
import { Screen } from "@/components/ui/Screen";
import { Skeleton } from "@/components/ui/Skeleton";
import { useTrip } from "@/context/TripContext";
import { useGetEvent, useUpdateEvent } from "@/hooks/api/useEvents";
import { useGetConversations } from "@/hooks/api/useMessages";
import useI18nTime from "@/hooks/i18n/useI18nTime";
import dayjs from "@/lib/dayjs-config";
import { toLabel } from "@/lib/eventUtils";
import { containsUser } from "@/lib/utils";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { Pressable, RefreshControl, Text, View, useColorScheme } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

const SectionTitle = ({ children, action, onAction, meta }: {
    children: ReactNode,
    action?: string,
    onAction?: () => void,
    meta?: string
}) => (
    <View className="flex-row items-center justify-between mb-3">
        <View className="flex-row items-center gap-2">
            <Text className="text-xs font-extrabold uppercase tracking-widest text-amber-deep dark:text-amber">
                {children}
            </Text>
            {meta &&
                <Text className="text-xs font-semibold text-gray-400 dark:text-gray-500">
                    {meta}
                </Text>
            }
        </View>
        {action &&
            <Pressable onPress={onAction}>
                <Text className="text-xs font-bold text-amber-deep dark:text-amber">
                    {action}
                </Text>
            </Pressable>
        }
    </View>
);

export default function EventDetails() {

    const { eventId } = useLocalSearchParams<{ eventId: string }>();
    const { trip, me } = useTrip();
    const isDark = useColorScheme() === "dark";
    const { formatDate, formatHour, formatDuration } = useI18nTime();

    const { data: event, refetch, isRefetching } = useGetEvent(trip?._id, eventId);
    const updateEvent = useUpdateEvent(trip?._id, eventId);
    /** Le fil de l'event : dernier message et non-lu sont déjà servis par cet endpoint. */
    const { data: conversations } = useGetConversations(trip?._id, me?._id);

    const isAttendee = useMemo(() => !!me && containsUser(me, event?.attendees), [me, event]);

    const ownerIds = useMemo(
        () => new Set(event?.owners?.map(o => o._id) ?? []),
        [event?.owners]
    );
    const owner = event?.owners?.[0];

    const attendeesCount = event?.attendees?.length ?? 0;
    /** `(orga)` reste la seule trace du rôle d'organisateur une fois les avatars empilés. */
    const attendeeNames = useMemo(
        () => (event?.attendees ?? [])
            .map(u => `${u.name}${ownerIds.has(u._id) ? " (orga)" : ""}`)
            .join(", "),
        [event?.attendees, ownerIds]
    );

    const onJoinClick = async () => {
        if (!event || !me)
            return;
        const newAttendees = isAttendee
            ? event.attendees?.filter(u => u._id !== me._id)
            : [...(event.attendees ?? []), me];
        await updateEvent.mutateAsync({
            ...event,
            attendees: newAttendees
        });
    }

    const goEdit = () => router.push({
        pathname: "/[id]/events/[eventId]/edit",
        params: { id: trip._id, eventId }
    });
    const goEditUsers = () => router.push({
        pathname: "/[id]/events/[eventId]/edit-users",
        params: { id: trip._id, eventId }
    });

    if (!event)
        return (
            <Screen className="bg-mist dark:bg-ink">
                <View className="mx-4 mt-2 rounded-3xl overflow-hidden">
                    <Skeleton height={220} />
                </View>
                <View className="gap-3 px-5 pt-10">
                    <Skeleton height={12} width={90} />
                    <Skeleton height={40} />
                    <Skeleton height={12} width={110} />
                    <Skeleton height={64} />
                </View>
            </Screen>
        );

    const typeLabel = toLabel(event);
    const goodsTotal = event.goodsCount?.total ?? 0;
    const goodsMissing = event.goodsCount?.missing ?? 0;
    const messageCount = event.messageCount ?? 0;
    const goodsTotalLabel = goodsTotal === 0
        ? "Aucun article"
        : `${goodsTotal} article${goodsTotal > 1 ? "s" : ""}`;
    const messagesLabel = messageCount === 0
        ? "Aucun message"
        : `${messageCount} message${messageCount > 1 ? "s" : ""}`;

    const conversation = conversations?.conversations?.find(c => c.conversationId === String(eventId));
    const unreadCount = conversation?.unreadCount ?? 0;
    /** Un aperçu du dernier message vaut mieux qu'un volume : on sait qui a parlé et de quoi. */
    const discussionSubtitle = conversation?.lastMessage
        ? `${conversation.lastMessageUser?.name ? `${conversation.lastMessageUser.name} : ` : ""}${conversation.lastMessage}`
        : messagesLabel;
    const lastMessageAgo = conversation?.lastMessageDate
        ? formatDuration(conversation.lastMessageDate)
        : "";

    /** Pastille de date : relative quand l'event est proche, absolue au-delà, « Terminé » une fois passé. */
    const datePill = (() => {
        if (!event.startDate)
            return null;
        const start = dayjs(event.startDate);
        const end = event.endDate ? dayjs(event.endDate) : null;
        const hours = end ? ` · ${formatHour(event.startDate)} – ${formatHour(event.endDate)}` : "";
        if ((end ?? start).isBefore(dayjs()))
            return {
                text: `Terminé · ${formatDate(event.startDate, { day: "numeric", month: "short" } as any)}`,
                muted: true
            };
        const dayDiff = start.startOf("day").diff(dayjs().startOf("day"), "day");
        if (dayDiff === 0)
            return { text: `Aujourd'hui${hours}`, muted: false };
        if (dayDiff === 1)
            return { text: `Demain${hours}`, muted: false };
        if (dayDiff > 1 && dayDiff < 7)
            return { text: `${start.fromNow()}${hours}`, muted: false };
        return {
            text: `${formatDate(event.startDate, { weekday: "short", day: "numeric", month: "short" } as any)}${hours}`,
            muted: false
        };
    })();

    return (
        <Screen className="bg-mist dark:bg-ink">
            <Animated.ScrollView
                contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
                refreshControl={
                    <RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor="#EE8B33" />
                }
            >

                {/* --- Héro : illustration + identité de l'event --- */}
                <Animated.View entering={FadeInDown.duration(400)} className="mx-4 mt-2 rounded-3xl overflow-hidden">
                    <LinearGradient
                        colors={['#16265C', '#101736']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0.8 }}
                        style={{
                            alignItems: "center",
                            paddingHorizontal: 16,
                            paddingTop: 28,
                            paddingBottom: 56,
                        }}
                    >
                        <View className="h-30 w-30 rounded-full bg-amber/15 items-center justify-center my-3">
                            <EventIcon name={event?.type} size="lg" />
                        </View>

                        {datePill ? (
                            <View className={`flex-row items-center gap-1.5 rounded-full px-3 py-1.5 border ${datePill.muted
                                ? "bg-white/5 border-white/15"
                                : "bg-amber/20 border-amber/45"
                                }`}>
                                <IconSymbol name="calendar" size={12} color={datePill.muted ? "#9CA3AF" : "#F7B74A"} />
                                <Text className={`text-xs font-semibold ${datePill.muted ? "text-white/50" : "text-amber"}`} numberOfLines={1}>
                                    {datePill.text}
                                </Text>
                            </View>
                        ) : (
                            <Pressable
                                onPress={goEdit}
                                className="flex-row items-center gap-1.5 border border-dashed border-amber/55 bg-white/5 rounded-full px-3 py-1.5"
                            >
                                <IconSymbol name="calendar" size={12} color="#F7B74A" />
                                <Text className="text-xs font-semibold text-white/70">
                                    Définir la date
                                </Text>
                            </Pressable>
                        )}

                        <Text className="text-3xl font-extrabold text-white text-center mt-3">
                            {event.name}
                        </Text>
                        <View className="flex-row items-center gap-1.5 mt-1">
                            <Text className="text-sm capitalize text-white/60">
                                {typeLabel}
                            </Text>
                            {owner &&
                                <>
                                    <Text className="text-sm text-white/30">·</Text>
                                    <Text className="text-sm text-white/60" numberOfLines={1}>
                                        Créé par {owner.name}
                                    </Text>
                                </>}
                        </View>
                    </LinearGradient>
                </Animated.View>

                {/* --- CTA participation, chevauchant le héro --- */}
                <Animated.View entering={FadeInDown.delay(80).duration(400)} className="items-center -mt-6 z-10">
                    <Button
                        key={isAttendee ? "attending-button" : "attend-button"}
                        variant="none"
                        onPress={onJoinClick}
                        isLoading={updateEvent.isPending}
                        // elevation : les classes shadow-* ne rendent pas sur Android.
                        style={{ elevation: isAttendee ? 3 : 8 }}
                        className={`flex-row items-center gap-2 py-3 rounded-full ${isAttendee
                            ? "px-6 bg-white dark:bg-night border-2 border-amber-deep"
                            : "px-8 bg-amber"
                            }`}
                    >
                        {isAttendee && !updateEvent.isPending &&
                            <IconSymbol name="checkmark" size={15} color="#EE8B33" />
                        }
                        <Text className={`text-sm font-extrabold tracking-wide ${isAttendee ? "text-amber-deep dark:text-amber" : "text-night"}`}>
                            {isAttendee ? "PARTICIPANT" : "PARTICIPER"}
                        </Text>
                    </Button>
                </Animated.View>

                <View className="px-5 pt-4 gap-6">

                    {/* --- Compteurs : calculés à la lecture par l'API --- */}
                    <Animated.View
                        entering={FadeInDown.delay(160).duration(400)}
                        className="rounded-2xl bg-white dark:bg-night border border-mist dark:border-white/10 overflow-hidden"
                        style={{ elevation: 2 }}
                    >
                        <Pressable
                            onPress={() => router.push({
                                pathname: "/[id]/goods",
                                params: {
                                    id: trip._id,
                                    title: event.name,
                                    eventId
                                }
                            })}
                            className="flex-row items-center gap-3 p-4 active:opacity-80"
                        >
                            <View className="h-10 w-10 rounded-xl bg-amber/20 items-center justify-center">
                                <IconSymbol name="cart" size={18} color="#EE8B33" />
                            </View>
                            <View className="flex-1">
                                <Text className="text-[13.5px] font-bold text-night dark:text-white">
                                    Liste de course
                                </Text>
                                <Text className="text-[11.5px] text-gray-500 dark:text-gray-400">
                                    {goodsTotalLabel}
                                </Text>
                            </View>
                            {goodsMissing > 0 &&
                                <View className="flex-row items-center gap-1 rounded-full bg-amber/40 dark:bg-amber/25 px-2 py-0.5">
                                    <Text className="text-[11px] font-bold text-night dark:text-amber">
                                        {goodsMissing} restant{goodsMissing > 1 ? "s" : ""}
                                    </Text>
                                    <IconSymbol name="exclamationmark" size={11} color="#EE8B33" />
                                </View>}
                            <IconSymbol name="chevron.right" size={16} color="#9CA3AF" />
                        </Pressable>

                        <Pressable
                            onPress={() => router.push({
                                pathname: "/[id]/chat",
                                params: {
                                    id: trip._id,
                                    eventId,
                                    title: event.name
                                }
                            })}
                            className="flex-row items-center gap-3 p-4 border-t border-mist dark:border-white/10 active:opacity-80"
                        >
                            <View className="relative">
                                <View className="h-10 w-10 rounded-xl bg-night/10 dark:bg-white/15 items-center justify-center">
                                    <IconSymbol name="message" size={18} color={isDark ? "#F6F8FD" : "#16265C"} />
                                </View>
                                {unreadCount > 0 &&
                                    <View className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-amber-deep items-center justify-center">
                                        <Text className="text-[10px] font-bold text-white">
                                            {unreadCount > 9 ? "9+" : unreadCount}
                                        </Text>
                                    </View>}
                            </View>
                            <View className="flex-1">
                                <View className="flex-row items-center justify-between">
                                    <Text className="text-[13.5px] font-bold text-night dark:text-white">
                                        Discussion
                                    </Text>
                                    {!!lastMessageAgo &&
                                        <Text className="text-[10.5px] text-gray-400">
                                            {lastMessageAgo}
                                        </Text>}
                                </View>
                                <Text className="text-[11.5px] text-gray-500 dark:text-gray-400" numberOfLines={1}>
                                    {discussionSubtitle}
                                </Text>
                            </View>
                            <IconSymbol name="chevron.right" size={16} color="#9CA3AF" />
                        </Pressable>
                    </Animated.View>

                    {/* --- Description --- */}
                    <View>
                        <SectionTitle>Description</SectionTitle>
                        {event?.details ? (
                            <Text className="text-[13.5px] leading-6 text-gray-500 dark:text-gray-400">
                                {event.details}
                            </Text>
                        ) : (
                            <Text className="text-sm italic text-gray-400">
                                Pas encore de description.{" "}
                                <Text
                                    onPress={goEdit}
                                    className="not-italic font-bold text-amber-deep dark:text-amber"
                                >
                                    Ajouter
                                </Text>
                            </Text>
                        )}
                    </View>

                    {/* --- Participants --- */}
                    <View>
                        <SectionTitle
                            action={attendeesCount > 0 ? "Modifier" : "Ajouter"}
                            onAction={goEditUsers}
                            meta={attendeesCount > 0 ? `${attendeesCount} participant${attendeesCount > 1 ? "s" : ""}` : undefined}
                        >
                            Participants
                        </SectionTitle>
                        {attendeesCount > 0 ? (
                            <View className="gap-2">
                                <View className="flex-row items-center gap-3">
                                    <AvatarsGroup
                                        maxLength={4}
                                        size2="sm"
                                        avatars={(event.attendees ?? []).map(u => ({
                                            avatar: u.avatar,
                                            alt: u.name.charAt(0)
                                        }))}
                                    />
                                    {me && isAttendee &&
                                        <Chip variant="contained" text="Moi" size="xsmall" />
                                    }
                                </View>
                                <Text numberOfLines={1} ellipsizeMode="tail" className="text-[13px] text-gray-500 dark:text-gray-400">
                                    {attendeeNames}
                                </Text>
                            </View>
                        ) : (
                            <Pressable onPress={goEditUsers} className="flex-row items-center gap-3">
                                <View className="h-10 w-10 rounded-full border border-dashed border-gray-300 dark:border-white/25 items-center justify-center">
                                    <IconSymbol name="plus" size={16} color="gray" />
                                </View>
                                <Text className="text-sm text-gray-400">
                                    Personne ne participe encore — sois le premier
                                </Text>
                            </Pressable>
                        )}
                    </View>

                </View>
            </Animated.ScrollView>
        </Screen>
    )
}
