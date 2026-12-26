import { usePostLinkPreview } from "@/hooks/api/useLinkPreview";
import useColors from "@/hooks/styles/useColors";
import { canonicalizeAffiliateUrl } from "@/lib/awin";
import { isValidUrl } from "@/lib/utils";
import { Link, TripStop } from "@/types/models";
import { BottomSheetTextInput } from "@gorhom/bottom-sheet";
import * as Clipboard from 'expo-clipboard';
import { Image, ImageBackground } from "expo-image";
import React, { useState } from "react";
import { Control, useController } from "react-hook-form";
import { Linking, Pressable, Text, useColorScheme, View } from "react-native";
import Animated, { BounceIn, BounceOut, SlideInLeft, SlideOutRight } from "react-native-reanimated";
import { Toast } from "toastify-react-native";
import { Button } from "../ui/Button";
import { IconSymbol } from "../ui/IconSymbol";
import { Skeleton } from "../ui/Skeleton";

interface AccommodationFormProps {
    control: Control<TripStop>;
}

export const BottomAccommodationForm = ({ control }: AccommodationFormProps) => {
    const [input, setInput] = useState<string>("");

    const isDark = useColorScheme() === "dark";

    const { field: { value: accommodation, onChange: setAccommodation } } = useController({
        control,
        name: "accommodation"
    });
    const [isPreviewing, setIsPreviewing] = useState(false);

    const { inputPlaceHolder } = useColors();
    const postLinkPreview = usePostLinkPreview();

    const handleSubmitLink = async (data: Omit<Link, '_id'>) => {
        setAccommodation(data);
        setInput("");
        setIsPreviewing(false);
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
        const text = await Clipboard.getStringAsync();

        if (!isValidUrl(text)) {
            Toast.warn("Le lien utilisé n'est pas valide");
            return;
        }
        // Assainissement : un lien tracké collé est ramené à son URL canonique
        // avant preview et persistance (jamais d'awinaffid stocké ou partagé).
        const url = canonicalizeAffiliateUrl(text);
        setIsPreviewing(true);
        try {
            const response = await postLinkPreview.mutateAsync(url);
            if (response.success && response.data) {
                // Full link preview available
                await handleSubmitLink(response.data);
            } else {
                // Fallback when preview fails but URL is valid
                const urlObj = new URL(url);
                await handleSubmitLink({
                    title: urlObj.hostname,
                    url,
                    image: "",
                    icon: ""
                });
                Toast.warn("Prévisualisation non disponible");
            }
        } catch {
            setIsPreviewing(false);
        }

    }

    if (isPreviewing || accommodation) {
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
                className="">
                <Pressable
                    onPress={onLinkClick}
                    className="rounded-xl bg-white dark:bg-night shadow-sm border border-mist dark:border-white/10 gap-1 pb-2 overflow-hidden active:opacity-70"
                >
                    <ImageBackground
                        source={accommodation?.image}
                        style={{
                            height: 180,
                            width: "100%",
                            flex: 1,
                            alignItems: "flex-end",
                            borderTopLeftRadius: 16,
                            borderTopRightRadius: 16
                        }}
                        contentFit="cover"
                    >
                        <View className="flex-1 items-end p-3 w-full">
                            <View className="flex-1 justify-between">
                                <Button
                                    onPress={() => setAccommodation(null)}
                                    className="p-1 bg-danger/10 dark:bg-danger/20 w-10 rounded-full items-center">
                                    <IconSymbol name="trash" color="#E5484D" />
                                </Button>
                                <View>
                                    <Image source={accommodation?.icon}
                                        style={{
                                            width: 40,
                                            height: 40,
                                            borderRadius: 10
                                        }}
                                    />
                                </View>
                            </View>
                        </View>
                    </ImageBackground>
                    <View className="mx-1 p-2">
                        <Text className="font-bold text-lg text-night dark:text-white">
                            {accommodation?.title}
                        </Text>
                        <Text className="text-amber-deep dark:text-amber italic underline text-sm py-2">
                            Voir le détail
                        </Text>
                    </View>
                </Pressable>
            </Animated.View>
        )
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
