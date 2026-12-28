import { IconSymbol } from "@/components/ui/IconSymbol";
import useColors from "@/hooks/styles/useColors";
import {
    isFormLinkValueValid,
    pasteFormLink,
    type FormLinkPasteHandler,
} from "@/lib/formLink";
import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, type ComponentRef } from "react";
import { useController } from "react-hook-form";
import { Pressable, TextInput, useColorScheme } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { Toast } from "toastify-react-native";

export const FormLink = ({
    control,
    name,
    placeholder = "https://www.example...",
    required = true,
    autoFocus = false,
    pattern = /^(https?:\/\/)[\w\.-]+(\/[\w\.-]*)*$/,
    validate,
    onPaste,
    onClear
}: {
    control: any;
    name: string;
    placeholder?: string;
    required?: boolean;
    autoFocus?: boolean;
    pattern?: RegExp,
    validate?: (value: string) => boolean,
    onPaste: FormLinkPasteHandler,
    onClear?: () => void
}) => {
    const {
        field: { value, onChange },
        fieldState: { error }
    } = useController({
        name,
        control,
        rules: {
            required: required ? "Le lien est requis" : false,
            // Un validateur métier (HTTPS canonique, deep link…) est autoritaire :
            // le pattern générique ne doit pas rejeter une valeur qu'il accepte.
            pattern: validate ? undefined : {
                value: pattern,
                message: "Format de lien invalide"
            },
            validate: validate
                ? (value: string) => isFormLinkValueValid(value, pattern, validate) || "Format de lien invalide"
                : undefined
        }
    });

    const shakeAnimation = useSharedValue(0);
    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: shakeAnimation.value }]
    }));

    useEffect(() => {
        if (error) {
            // Faux positif React Compiler : mutation volontaire d'un shared value Reanimated.
            // eslint-disable-next-line react-hooks/immutability
            shakeAnimation.value = withRepeat(
                withTiming(20, { duration: 100, easing: Easing.linear }),
                4,
                true
            );
        }
    }, [error, shakeAnimation]);

    const { inputPlaceHolder } = useColors();
    const isDark = useColorScheme() === "dark";
    const textInputRef = useRef<ComponentRef<typeof TextInput>>(null);

    useEffect(() => {
        if (error) textInputRef.current?.focus();
    }, [error]);

    const handlePaste = () => {
        void pasteFormLink({
            readClipboard: () => Clipboard.getStringAsync(),
            onChange,
            onPaste,
            pattern,
            validate,
        }).then((result) => {
            if (result.status === "success") {
                Toast.info(result.extracted ? "Lien extrait et collé !" : "Lien collé !");
                return;
            }
            if (result.status === "invalid")
                Toast.info("Aucun lien valide trouvé");
            else if (result.status === "clipboard-error")
                Toast.warn("Impossible de lire le presse-papiers");
            // En cas de paste-error, le callback porte déjà le feedback d'échec :
            // ne surtout pas afficher le toast de succès ni ajouter un double toast.
        }).catch(() => {
            Toast.warn("Impossible de coller le lien");
        });
    };

    // Add helper
    const hasValidLink = value && isFormLinkValueValid(value, pattern, validate);

    // Add clear handler
    const handleClear = () => {
        onChange("");
        onClear?.();
        textInputRef.current?.focus();
    };

    return (
        <Animated.View style={animatedStyle} className="flex-row items-center bg-white dark:bg-night border border-mist dark:border-white/10 focus:border-amber-deep rounded-2xl h-12">
            <TextInput
                onChangeText={onChange}
                value={value}
                className="flex-1 text-night dark:text-white h-full items-start normal-case p-3"
                placeholderTextColor={inputPlaceHolder}
                ref={textInputRef}
                placeholder={placeholder}
                style={{ textAlignVertical: "top" }}
                autoFocus={autoFocus}
                editable={!hasValidLink}
            />
            {hasValidLink ? (
                <Pressable onPress={handleClear} className="p-1 h-full justify-center items-center">
                    <IconSymbol name="xmark.circle" size={20} color="#EE8B33" />
                </Pressable>
            ) : (
                <Pressable onPress={handlePaste} className="p-1 h-full justify-center items-center">
                    <IconSymbol name="doc.on.doc" size={20} color={isDark ? "#F6F8FD" : "#16265C"} />
                </Pressable>
            )}
        </Animated.View>
    );
};
