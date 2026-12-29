import useColors from "@/hooks/styles/useColors";
import { Trip } from "@/types/models";
import { Control, useController, useFieldArray } from "react-hook-form";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown, SlideInRight, SlideOutRight } from "react-native-reanimated";
import { FormText } from "../form/FormText";
import { Button } from "../ui/Button";
import { Checkbox } from "../ui/Checkbox";
import { IconSymbol } from "../ui/IconSymbol";

const MAX_USERS_LENGTH = 20;

export const TripUsersForm = ({ control, selected = -1  }: { control: Control<Trip>, selected?: number }) => {

    const { fields: users, append, remove } = useFieldArray({
        control,
        name: "users",
        keyName: "key",
        rules: {
            minLength: 1,
            maxLength: MAX_USERS_LENGTH
        }
    });

    const { field: { value: isPrivate, onChange: setIsPrivate } } = useController({
        control,
        name: "isPrivate"
    });
    const { text } = useColors();


    return (
        <View className="gap-4">
            <View className="flex gap-5">
                <Button className={`flex-row items-center justify-evenly rounded-xl py-2 ${!isPrivate && "border-2 border-amber-deep bg-amber/10 dark:bg-amber/10"}`}
                    onPress={() => setIsPrivate(false)}>
                    <IconSymbol name={!isPrivate ? "number.circle.fill" : "number.circle"} size={24} color={text} />
                    <View className="max-w-[60%]">
                        <Text className="text-xl font-bold dark:text-white">
                            Ouvert
                        </Text>
                        <Text numberOfLines={5} className="text-xs text-night/70 dark:text-white/60">
                            Tes amis à qui tu partageras le lien pourront créer leur profil au moment de rejointre le projet.
                        </Text>
                    </View>
                    <View className="w-7 h-7">
                        <Checkbox checked={!isPrivate} />
                    </View>
                </Button>
                <Button
                    onPress={() => setIsPrivate(true)}
                    className={`flex-row items-center justify-evenly rounded-xl py-2 ${isPrivate && "border-2 border-amber-deep bg-amber/10 dark:bg-amber/10"}`}>
                    <IconSymbol name={isPrivate ? "lock.fill" : "lock"} size={24} color={text} />
                    <View className="max-w-[60%]">
                        <Text className="font-bold text-xl dark:text-white">
                            Fermé
                        </Text>
                        <Text numberOfLines={5} className="text-xs text-night/70 dark:text-white/60">
                            Tu es le seul à pouvoir créer des profil d&apos;utilisateurs. Tes amis à qui tu partageras le lien devront choisir un profil que tu auras créer.
                        </Text>
                    </View>
                    <View className="w-7 h-7">
                        <Checkbox checked={!!isPrivate} />
                    </View>
                </Button>
            </View>

            <View className="border-t mx-5 py-2 dark:border-white/10 border-night/10">
                <Text className="text-sm font-bold dark:text-white">
                    Ajoute tes amis
                </Text>
                <View className="gap-2 p-1 rounded-t-lg">
                    {users?.map((item, index) => (
                        <Animated.View key={item.key}
                            entering={SlideInRight}
                            exiting={SlideOutRight}
                        >
                            <FormText
                                key={item.key}
                                control={control}
                                name={`users.${index}.name`}
                                rules={{
                                    required: "Le nom du participant est requis.",
                                    maxLength: {
                                        value: 25,
                                        message: "Le nom du participant ne doit pas dépasser 25 caractères."
                                    }
                                }}
                                disabled={!!item._id}
                                 endAdornment={
                                    (selected === index || !item._id) ? (
                                        <Pressable
                                            className="mx-2"
                                            disabled={selected===index}
                                            onPress={() => selected !== index && remove(index)}>
                                            {selected === index ?
                                                <Text className="font-bold bg-amber rounded-md p-1 text-night">Moi</Text> :
                                                <IconSymbol name="xmark.circle" size={24} />}
                                        </Pressable>
                                    ) : null
                                }


                            />
                        </Animated.View>
                    ))}
                    {users?.length < MAX_USERS_LENGTH &&
                        <Animated.View entering={FadeInDown}
                            exiting={FadeOutDown}
                        >
                            <Pressable className="rounded-b-lg"
                                onPress={() => {
                                    append({ name: "", _id: "" });
                                }}>
                                <Text className="text-sm font-bold text-amber-deep p-2">
                                    Ajouter un participant
                                </Text>
                            </Pressable>
                        </Animated.View>
                    }
                </View>
            </View>
        </View>
    )
}
