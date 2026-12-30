import useColors from "@/hooks/styles/useColors";
import { useEffect, useRef, type ComponentRef } from "react";
import { useController } from "react-hook-form";
import { Text, TextInput, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

export const FormText = ({ control, name, placeholder, rules, endAdornment, autoFocus, disabled }: {
    control: any,
    name: string,
    placeholder?: string,
    rules?: object,
    endAdornment?: React.ReactNode,
    autoFocus?: boolean,
    disabled?: boolean
}) => {

    const { field: { value, onChange },
        fieldState: { error, } } = useController({
        name,
        control,
        rules
    });

    const shakeAnimation = useSharedValue(0);
    const animatedStyle = useAnimatedStyle(() => {
        return {
            transform: [
                {
                    translateX: shakeAnimation?.value
                }
            ]
        }
    });

    useEffect(() => {
        if (error) {
            // Faux positif React Compiler : mutation volontaire d'un shared value Reanimated.
            // eslint-disable-next-line react-hooks/immutability
            shakeAnimation.value = withRepeat(withTiming(20, {
                duration: 100,
                easing: Easing.linear,
            }), 4, true);
        }
    }, [error, shakeAnimation]);

    const { inputPlaceHolder } = useColors();

    const textInputRef = useRef<ComponentRef<typeof TextInput>>(null);
    useEffect(() => {
        if (error)
            textInputRef.current?.focus();
    }, [error]);


    return (
        <View>
            <Animated.View style={animatedStyle}
                className={`flex-row items-center ${disabled ? 'bg-white/60 dark:bg-night/60 opacity-60' : 'bg-white dark:bg-night'} border border-mist dark:border-white/10 focus:border-amber-deep rounded-2xl h-12`}>
                <TextInput
                    onChangeText={onChange}
                    value={value}
                    className="flex-1 text-night dark:text-white h-full items-start normal-case p-3"
                    placeholderTextColor={inputPlaceHolder}
                    ref={textInputRef}
                    placeholder={placeholder}
                    style={{
                        textAlignVertical: "top",
                    }}
                    autoFocus={autoFocus}
                    editable={!disabled}

                />
                {endAdornment &&
                    <View
                        className="flex"
                    >
                        {endAdornment}
                    </View>
                }
            </Animated.View>
            {!!error?.message &&
                <Text
                    accessibilityRole="alert"
                    accessibilityLiveRegion="polite"
                    className="text-danger text-sm mt-1 ml-3"
                >
                    {error.message}
                </Text>
            }
        </View>
    )
}
