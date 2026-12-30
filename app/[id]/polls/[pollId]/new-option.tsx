import { FormLink } from "@/components/form/FormLink";
import { FormText } from "@/components/form/FormText";
import { Button } from "@/components/ui/Button";
import { DateRangeCalendar } from "@/components/ui/DateRangeCalendar";
import { IconSymbol } from "@/components/ui/IconSymbol";
import { Skeleton } from "@/components/ui/Skeleton";
import styles from "@/constants/Styles";
import { usePostLinkPreview } from "@/hooks/api/useLinkPreview";
import { useGetPoll, usePutPoll } from "@/hooks/api/usePolls";
import {
    createLinkPreviewRequestGuard,
    getLinkPreviewHostname,
    isLinkPreviewSubmissionBlocked,
    isValidLinkPreviewInput,
    LINK_PREVIEW_FALLBACK_MESSAGE,
    toHousingPollOptionPayload,
    type LinkPreviewHousingPollOptionPayload,
} from "@/lib/linkPreview";
import type { DatePollOption, HousingPollOption, OtherPollOption, PollOption } from "@/types/models";
import { Image } from "expo-image";
import * as Linking from "expo-linking";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Pressable, Text, View } from "react-native";
import Animated, { BounceIn, BounceOut } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Toast } from "toastify-react-native";

interface NewPollOptionFormValues {
    startDate: string;
    endDate: string;
    url: string;
    title: string;
    image: string;
    icon: string;
    value: string;
}

const EMPTY_HOUSING_OPTION: LinkPreviewHousingPollOptionPayload = {
    url: "",
    title: "",
    image: "",
    icon: "",
};

const DEFAULT_VALUES: NewPollOptionFormValues = {
    startDate: "",
    endDate: "",
    ...EMPTY_HOUSING_OPTION,
    value: "",
};

export default function NewPollOptionPage() {
    const { id, pollId } = useLocalSearchParams<{ id: string, pollId: string }>();
    const router = useRouter();

    const { data: poll } = useGetPoll(id, pollId);
    const updatePoll = usePutPoll(id, pollId);
    const postLinkPreview = usePostLinkPreview();
    const { mutateAsync } = postLinkPreview;
    const [requestGuard] = useState(createLinkPreviewRequestGuard);
    const previewPendingRef = useRef(false);
    const isSubmittingRef = useRef(false);

    const {
        control,
        register,
        handleSubmit,
        reset,
        setValue,
    } = useForm<NewPollOptionFormValues>({ defaultValues: DEFAULT_VALUES });
    const option = useWatch({ control }) as NewPollOptionFormValues;
    const hostname = getLinkPreviewHostname(option.url);

    useEffect(() => {
        if (poll?.type === "DatesPoll") {
            register("startDate", { required: true });
            register("endDate", { required: true });
        }
    }, [poll?.type, register]);

    useEffect(() => () => {
        requestGuard.invalidate();
        previewPendingRef.current = false;
    }, [requestGuard]);

    const clearHousingOption = useCallback(() => {
        requestGuard.invalidate();
        previewPendingRef.current = false;
        reset({ ...EMPTY_HOUSING_OPTION });
    }, [requestGuard, reset]);

    const handlePasteLink = useCallback(async (url: string): Promise<boolean> => {
        const requestId = requestGuard.begin();
        previewPendingRef.current = false;

        if (!isValidLinkPreviewInput(url))
            return false;

        previewPendingRef.current = true;
        try {
            const response = await mutateAsync(url);
            if (!response || !requestGuard.isCurrent(requestId))
                return false;

            // Reset uniquement avec le payload housing whitelisté, jamais avec le DTO.
            reset(toHousingPollOptionPayload(response));
            if (response.fallback)
                Toast.info(LINK_PREVIEW_FALLBACK_MESSAGE);
            return true;
        } catch {
            // L'intercepteur Axios gère le toast. La saisie reste dans FormLink.
            return false;
        } finally {
            if (requestGuard.isCurrent(requestId))
                previewPendingRef.current = false;
        }
    }, [mutateAsync, requestGuard, reset]);

    const handleLinkClick = async (url: string) => {
        try {
            await Linking.openURL(url);
        } catch (err) {
            console.error(err);
        }
    };

    const onSubmit = async (data: NewPollOptionFormValues) => {
        if (isLinkPreviewSubmissionBlocked({
            isPreviewPending: previewPendingRef.current || postLinkPreview.isPending,
            isSubmitting: isSubmittingRef.current || updatePoll.isPending,
        }))
            return;

        isSubmittingRef.current = true;
        try {
            let typedOption: PollOption;

            if (poll?.type === "DatesPoll") {
                typedOption = {
                    startDate: new Date(data.startDate),
                    endDate: new Date(data.endDate),
                } as DatePollOption;
            }
            else if (poll?.type === "HousingPoll") {
                typedOption = {
                    url: data.url,
                    title: data.title,
                    image: data.image ?? "",
                    icon: data.icon ?? "",
                } as HousingPollOption;
            }
            else {
                typedOption = { value: data.value } as OtherPollOption;
            }

            await updatePoll.mutateAsync({ newOptions: [typedOption] });
            Toast.success("Option ajoutée");
            router.back();
        } catch {
            // Toast already handled by axios interceptor
        } finally {
            isSubmittingRef.current = false;
        }
    };

    const isSubmissionBlocked = isLinkPreviewSubmissionBlocked({
        isPreviewPending: postLinkPreview.isPending,
        isSubmitting: updatePoll.isPending,
    });

    if (!poll)
        return (
            <View style={styles.container}>
                <View className="gap-4 my-4 px-4">
                    <Skeleton height={50} />
                    <Skeleton height={50} />
                </View>
            </View>
        );

    return (
        <SafeAreaView style={styles.container} className="flex-1 bg-mist dark:bg-ink">
            <Animated.ScrollView
                className="flex-1 mx-4"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 24 }}
            >
                <View className="bg-white dark:bg-night rounded-2xl p-4 mb-4 shadow-sm border border-mist dark:border-white/10">
                    <Text className="text-lg font-semibold text-night dark:text-white mb-3">
                        {poll.type === "DatesPoll" && "Proposer des dates"}
                        {poll.type === "HousingPoll" && "Proposer un hébergement"}
                        {poll.type === "OtherPoll" && "Ajouter une option"}
                    </Text>

                    {poll.type === "DatesPoll" && (
                        <View className="gap-2">
                            <Text className="text-sm font-medium mb-1 text-night/70 dark:text-white/70">
                                Sélectionne une date de début et de fin
                            </Text>
                            <DateRangeCalendar
                                startDate={option.startDate || ""}
                                endDate={option.endDate || ""}
                                onChange={({ startDate, endDate }) => {
                                    setValue("startDate", startDate, { shouldValidate: true });
                                    setValue("endDate", endDate, { shouldValidate: true });
                                }}
                            />
                        </View>
                    )}

                    {poll.type === "HousingPoll" && (
                        <View className="gap-3">
                            {postLinkPreview.isPending ? (
                                <Animated.View entering={BounceIn} exiting={BounceOut}>
                                    <Skeleton height={40} />
                                </Animated.View>
                            ) : option.title ? (
                                <Animated.View entering={BounceIn} exiting={BounceOut}>
                                    <View className="rounded-xl overflow-hidden bg-mist dark:bg-ink">
                                        <View className="relative h-[200px] w-full bg-white dark:bg-night">
                                            {option.image ? (
                                                <Image
                                                    source={{ uri: option.image }}
                                                    style={{ height: "100%", width: "100%" }}
                                                    contentFit="cover"
                                                />
                                            ) : (
                                                <View
                                                    className="flex-1 items-center justify-center gap-2 px-4"
                                                    accessibilityLabel="Aucune image pour cet hébergement"
                                                >
                                                    <IconSymbol name="house.fill" size={48} color="#EE8B33" />
                                                    <Text className="text-sm text-night/60 dark:text-white/60 text-center">
                                                        {hostname || "Domaine indisponible"}
                                                    </Text>
                                                </View>
                                            )}

                                            <View className="absolute top-2 right-2">
                                                <Pressable
                                                    onPress={clearHousingOption}
                                                    accessibilityRole="button"
                                                    accessibilityLabel="Supprimer cette option"
                                                    className="p-2 bg-white/80 w-11 rounded-full items-center shadow-md border border-mist"
                                                >
                                                    <IconSymbol name="trash" color="#E5484D" size={20} />
                                                </Pressable>
                                            </View>

                                            <View className="absolute bottom-2 right-2 bg-white/80 dark:bg-night/80 rounded-lg p-1">
                                                {option.icon ? (
                                                    <Image
                                                        source={{ uri: option.icon }}
                                                        style={{ width: 40, height: 40, borderRadius: 10 }}
                                                    />
                                                ) : (
                                                    <View
                                                        className="w-10 h-10 items-center justify-center"
                                                        accessibilityLabel="Aucune icône pour cet hébergement"
                                                    >
                                                        <IconSymbol name="link" size={24} color="#EE8B33" />
                                                    </View>
                                                )}
                                            </View>
                                        </View>

                                        <Pressable
                                            onPress={() => void handleLinkClick(option.url)}
                                            accessibilityRole="link"
                                            className="mx-1 p-3 active:opacity-70"
                                        >
                                            <Text className="font-bold text-lg text-night dark:text-white">
                                                {option.title}
                                            </Text>
                                            {!!hostname && (
                                                <Text className="text-sm text-night/60 dark:text-white/60 pt-1">
                                                    {hostname}
                                                </Text>
                                            )}
                                            <Text className="text-amber-deep dark:text-amber italic underline text-sm py-2">
                                                Voir le détail
                                            </Text>
                                        </Pressable>
                                    </View>
                                </Animated.View>
                            ) : (
                                <FormLink
                                    control={control}
                                    name="url"
                                    placeholder="Colle un lien Airbnb, Abritel, Booking..."
                                    validate={isValidLinkPreviewInput}
                                    onPaste={handlePasteLink}
                                    onClear={clearHousingOption}
                                />
                            )}
                        </View>
                    )}

                    {poll.type === "OtherPoll" && (
                        <FormText
                            control={control}
                            placeholder="Nouvelle option"
                            name="value"
                            rules={{
                                required: true,
                                maxLength: 255
                            }}
                        />
                    )}
                </View>

                <Button
                    variant="contained"
                    icon="plus"
                    title="Ajouter"
                    onPress={() => {
                        void handleSubmit(onSubmit)();
                    }}
                    disabled={isSubmissionBlocked}
                    isLoading={updatePoll.isPending}
                />
            </Animated.ScrollView>
        </SafeAreaView>
    );
}
