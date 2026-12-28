import { Button } from "@/components/ui/Button";
import { usePostLinkPreview } from "@/hooks/api/useLinkPreview";
import type { PollInput } from "@/hooks/api/usePolls";
import {
    createLinkPreviewRequestGuard,
    getLinkPreviewHostname,
    isValidLinkPreviewInput,
    LINK_PREVIEW_FALLBACK_MESSAGE,
    resolveHousingPollOptionUpdate,
    settleLinkPreviewLoading,
    type LinkPreviewHousingPollOptionPayload,
    type LinkPreviewLoadingState,
} from "@/lib/linkPreview";
import { Image } from "expo-image";
import * as Linking from "expo-linking";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFieldArray, useWatch, type Control } from "react-hook-form";
import { Pressable, Text, View } from "react-native";
import Animated, { BounceIn, BounceOut, FadeIn, SlideOutDown } from "react-native-reanimated";
import { Toast } from "toastify-react-native";
import { FormLink } from "../form/FormLink";
import { IconSymbol } from "../ui/IconSymbol";
import { Skeleton } from "../ui/Skeleton";

const EMPTY_HOUSING_OPTION: LinkPreviewHousingPollOptionPayload = {
    url: "",
    title: "",
    image: "",
    icon: "",
};

interface HousingOptionsFormProps {
    control: Control<PollInput>;
    onPendingChange?: (isPending: boolean) => void;
}

interface HousingOptionItemProps {
    control: Control<PollInput>;
    index: number;
    fieldId: string;
    onPreview: (url: string, fieldId: string) => Promise<boolean>;
    onClear: (fieldId: string) => void;
    onRemove: () => void;
    isPending: boolean;
    onClick: (url: string) => void;
}

export const HousingOptionItem = ({
    control,
    index,
    fieldId,
    onPreview,
    onClear,
    onRemove,
    isPending,
    onClick,
}: HousingOptionItemProps) => {
    const option = useWatch({ control, name: `options.${index}` }) as LinkPreviewHousingPollOptionPayload | undefined;
    const hostname = getLinkPreviewHostname(option?.url ?? "");

    if (isPending)
        return (
            <Animated.View entering={BounceIn} exiting={BounceOut}>
                <Skeleton height={40} />
            </Animated.View>
        );

    return (
        <Animated.View
            entering={FadeIn}
            exiting={SlideOutDown}
            className="bg-mist dark:bg-ink rounded-b-lg rounded-t-xl gap-1 pb-2 overflow-hidden"
        >
            {option?.title ? (
                <>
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
                                onPress={onRemove}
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

                    <Button onPress={() => onClick(option.url)} className="mx-1 mt-1 p-2 justify-start">
                        <View className="flex-1">
                            <Text className="font-bold text-lg text-night dark:text-white">
                                {option.title}
                            </Text>
                            {!!hostname && (
                                <Text className="text-sm text-night/60 dark:text-white/60">
                                    {hostname}
                                </Text>
                            )}
                            <Text className="text-amber-deep dark:text-amber italic underline text-sm pt-1">
                                Voir le détail
                            </Text>
                        </View>
                    </Button>
                </>
            ) : (
                <View className="p-3">
                    <FormLink
                        control={control}
                        name={`options.${index}.url`}
                        placeholder="Colle un lien Airbnb, Abritel, Booking..."
                        validate={isValidLinkPreviewInput}
                        onPaste={(text) => onPreview(text, fieldId)}
                        onClear={() => onClear(fieldId)}
                    />
                </View>
            )}
        </Animated.View>
    );
};

export const HousingOptionsForm = ({ control, onPendingChange }: HousingOptionsFormProps) => {
    const { mutateAsync } = usePostLinkPreview();
    const [requestGuard] = useState(createLinkPreviewRequestGuard);
    const [loadingPreview, setLoadingPreviewState] = useState<LinkPreviewLoadingState | null>(null);
    const loadingPreviewRef = useRef<LinkPreviewLoadingState | null>(null);

    const setLoadingPreview = useCallback((next: LinkPreviewLoadingState | null) => {
        const wasPending = loadingPreviewRef.current !== null;
        const isPending = next !== null;
        loadingPreviewRef.current = next;
        setLoadingPreviewState(next);
        if (wasPending !== isPending)
            onPendingChange?.(isPending);
    }, [onPendingChange]);

    const { fields: options, append, remove, update } = useFieldArray({
        control,
        name: "options",
    });
    const optionsRef = useRef(options);

    useEffect(() => {
        optionsRef.current = options;
    }, [options]);

    useEffect(() => () => {
        requestGuard.invalidate();
        loadingPreviewRef.current = null;
        onPendingChange?.(false);
    }, [requestGuard, onPendingChange]);

    const handleLinkClick = async (url: string) => {
        try {
            await Linking.openURL(url);
        } catch (err) {
            console.error(err);
        }
    };

    const handlePreview = useCallback(async (url: string, fieldId: string): Promise<boolean> => {
        const requestId = requestGuard.begin();
        setLoadingPreview(null);

        // Une entrée invalide invalide aussi la requête précédente, sans en créer une nouvelle.
        if (!isValidLinkPreviewInput(url))
            return false;

        setLoadingPreview({ fieldId, requestId });
        try {
            const response = await mutateAsync(url);
            const target = resolveHousingPollOptionUpdate(
                optionsRef.current,
                fieldId,
                response,
                requestGuard,
                requestId
            );
            if (!target)
                return false;

            update(target.index, target.payload);
            if (response?.fallback)
                Toast.info(LINK_PREVIEW_FALLBACK_MESSAGE);
            return true;
        } catch {
            // L'intercepteur Axios porte le toast HTTP/réseau. La saisie est conservée.
            return false;
        } finally {
            const nextLoading = settleLinkPreviewLoading(
                loadingPreviewRef.current,
                fieldId,
                requestId
            );
            if (nextLoading !== loadingPreviewRef.current)
                setLoadingPreview(nextLoading);
        }
    }, [mutateAsync, requestGuard, setLoadingPreview, update]);

    const cancelPreview = useCallback((fieldId: string) => {
        if (loadingPreviewRef.current?.fieldId !== fieldId)
            return;

        requestGuard.invalidate();
        setLoadingPreview(null);
    }, [requestGuard, setLoadingPreview]);

    const handleRemove = useCallback((fieldId: string, index: number) => {
        cancelPreview(fieldId);
        optionsRef.current = optionsRef.current.filter((option) => option.id !== fieldId);
        remove(index);
    }, [cancelPreview, remove]);

    const handleAppend = useCallback(() => {
        append(EMPTY_HOUSING_OPTION);
    }, [append]);

    // Add default option on mount
    useEffect(() => {
        if (options.length === 0)
            handleAppend();
    }, [options.length, handleAppend]);

    return (
        <View className="gap-2 my-2">
            {options.map((option, index) => (
                <HousingOptionItem
                    key={option.id}
                    fieldId={option.id}
                    control={control}
                    index={index}
                    onPreview={handlePreview}
                    onClear={cancelPreview}
                    onRemove={() => handleRemove(option.id, index)}
                    isPending={loadingPreview?.fieldId === option.id}
                    onClick={handleLinkClick}
                />
            ))}

            <Button
                onPress={handleAppend}
                className="mt-3 p-3 bg-white dark:bg-night border border-mist dark:border-white/10 rounded-lg justify-start"
            >
                <IconSymbol name="plus.circle.fill" color="#EE8B33" size={20} />
                <Text className="text-amber-deep dark:text-amber font-medium ml-2">
                    Ajouter une option
                </Text>
            </Button>
        </View>
    );
};
