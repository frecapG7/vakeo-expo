import { usePostLinkPreview } from "@/hooks/api/useLinkPreview";
import useColors from "@/hooks/styles/useColors";
import {
    createLinkPreviewRequestGuard,
    isValidLinkPreviewInput,
    toLinkPayload,
    toLinkPreviewViewModel,
    type LinkPreviewLinkPayload,
} from "@/lib/linkPreview";
import { TripStop } from "@/types/models";
import { BottomSheetTextInput } from "@gorhom/bottom-sheet";
import * as Clipboard from 'expo-clipboard';
import { Image } from "expo-image";
import React, { useEffect, useState } from "react";
import { Control, useController } from "react-hook-form";
import { Linking, Pressable, Text, useColorScheme, View } from "react-native";
import Animated, { BounceIn, BounceOut, SlideInLeft, SlideOutRight } from "react-native-reanimated";
import { Toast } from "toastify-react-native";
import { Button } from "../ui/Button";
import { IconSymbol } from "../ui/IconSymbol";
import { Skeleton } from "../ui/Skeleton";

interface AccommodationFormProps {
    control: Control<TripStop>;
    onPendingChange?: (isPending: boolean) => void;
}

export const BottomAccommodationForm = ({ control, onPendingChange }: AccommodationFormProps) => {
    const [input, setInput] = useState<string>("");
    const [requestGuard] = useState(createLinkPreviewRequestGuard);

    const isDark = useColorScheme() === "dark";

    const { field: { value: accommodation, onChange: setAccommodation } } = useController({
        control,
        name: "accommodation"
    });

    const { inputPlaceHolder } = useColors();
    const postLinkPreview = usePostLinkPreview();

    useEffect(() => () => {
        requestGuard.invalidate();
        onPendingChange?.(false);
    }, [requestGuard, onPendingChange]);

    const handleSubmitLink = (data: LinkPreviewLinkPayload) => {
        setAccommodation(data);
        setInput("");
    };

    const onLinkClick = async () => {
        if (accommodation?.url) {
            try {
                await Linking.openURL(accommodation.url);
            } catch (err) {
                console.error("Failed to open URL:", err);
            }
        }
    };

    const onPaste = async () => {
        const text = (await Clipboard.getStringAsync()).trim();
        const requestId = requestGuard.begin();
        onPendingChange?.(false);
        setInput(text);

        if (!isValidLinkPreviewInput(text)) {
            Toast.warn("Le lien utilisé n'est pas valide");
            return;
        }

        onPendingChange?.(true);
        try {
            const response = await postLinkPreview.mutateAsync(text);
            if (!response || !requestGuard.isCurrent(requestId))
                return;

            const viewModel = toLinkPreviewViewModel(response);
            handleSubmitLink(toLinkPayload(response));
            if (viewModel.fallback)
                Toast.info("Prévisualisation partielle");
        } catch {
            // L'intercepteur Axios gère le toast HTTP/réseau. Le texte collé
            // reste dans le champ et le pending du hook termine tout seul.
        } finally {
            if (requestGuard.isCurrent(requestId))
                onPendingChange?.(false);
        }
    };

    if (postLinkPreview.isPending || accommodation) {
        if (!accommodation)
            return (
                <View>
                    <Skeleton height={40} />
                </View>
            );

        return (
            <Animated.View
                entering={SlideInLeft}
                exiting={SlideOutRight}
            >
                <View className="rounded-xl bg-white dark:bg-night shadow-sm border border-mist dark:border-white/10 gap-1 pb-2 overflow-hidden">
                    <View className="h-[180px] w-full bg-mist dark:bg-white/10">
                        {accommodation.image ? (
                            <Image
                                source={{ uri: accommodation.image }}
                                style={{ height: "100%", width: "100%" }}
                                contentFit="cover"
                            />
                        ) : (
                            <View
                                className="flex-1 items-center justify-center"
                                accessibilityLabel="Aucune image pour cet hébergement"
                            >
                                <IconSymbol name="house.fill" size={48} color="#EE8B33" />
                            </View>
                        )}

                        <View className="absolute top-3 right-3">
                            <Button
                                onPress={() => setAccommodation(null)}
                                className="p-1 bg-danger/10 dark:bg-danger/20 w-10 rounded-full items-center"
                            >
                                <IconSymbol name="trash" color="#E5484D" />
                            </Button>
                        </View>

                        <View className="absolute bottom-3 right-3 bg-white/80 dark:bg-night/80 rounded-lg p-1">
                            {accommodation.icon ? (
                                <Image
                                    source={{ uri: accommodation.icon }}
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
                        onPress={onLinkClick}
                        className="mx-1 p-2 active:opacity-70"
                        accessibilityRole="link"
                    >
                        <Text className="font-bold text-lg text-night dark:text-white">
                            {accommodation.title}
                        </Text>
                        {!!accommodation.description && (
                            <Text className="text-sm text-night/60 dark:text-white/60 pt-1">
                                {accommodation.description}
                            </Text>
                        )}
                        <Text className="text-amber-deep dark:text-amber italic underline text-sm py-2">
                            Voir le détail
                        </Text>
                    </Pressable>
                </View>
            </Animated.View>
        );
    }

    return (
        <View className="gap-1">
            <View className="flex-row bg-white dark:bg-night border border-mist dark:border-white/10 focus:border-amber-deep items-center px-2 rounded-2xl h-12">
                <IconSymbol name="house.fill" color={isDark ? "#F6F8FD" : "#16265C"} size={16} />
                <BottomSheetTextInput
                    value={input}
                    onChangeText={setInput}
                    className="flex-1 text-night dark:text-white h-full normal-case"
                    placeholderTextColor={inputPlaceHolder}
                    placeholder="Coller le lien de l'hébergement"
                    keyboardType="url"
                    autoCapitalize="none"
                    maxLength={37}
                    editable={false}

                />
                <View>
                    <Animated.View
                        entering={BounceIn}
                        exiting={BounceOut}>
                        <Button
                            className="bg-mist dark:bg-white/10 rounded-lg p-1 shadow"
                            disabled={postLinkPreview.isPending}
                            onPress={onPaste}
                        >
                            <IconSymbol name="doc.on.doc" size={16} color="#EE8B33" />
                        </Button>
                    </Animated.View>
                </View>

            </View>
        </View>
    );

};
