import { Trip } from "@/types/models";
import { Image } from "expo-image";
import { Control, useController } from "react-hook-form";
import { Pressable, Text, View } from "react-native";
import { FormText } from "../form/FormText";
import { FormTextArea } from "../form/FormTextArea";

const themes = [
    {
        "name": "Camping",
        "uri": "https://storage.googleapis.com/vakeo_dev/theme/camping.png"
    },
    {
        "name": "Bateau",
        "uri": "https://storage.googleapis.com/vakeo_dev/theme/bateau.png"
    },
    {
        "name": "Chalet",
        "uri": "https://storage.googleapis.com/vakeo_dev/theme/chalet.png"
    },
    {
        "name": "Escalade",
        "uri": "https://storage.googleapis.com/vakeo_dev/theme/escalade.png"
    },
    {
        "name": "Cafe",
        "uri": "https://storage.googleapis.com/vakeo_dev/theme/cafe.png"
    },

    {
        "name": "Maison",
        "uri": "https://storage.googleapis.com/vakeo_dev/theme/maison.png"
    },
    {
        "name": "Plage",
        "uri": "https://storage.googleapis.com/vakeo_dev/theme/plage.png"
    },
    {
        "name": "Hiver",
        "uri": "https://storage.googleapis.com/vakeo_dev/theme/hiver.png"
    },
    {
        "name": "Soiree",
        "uri": "https://storage.googleapis.com/vakeo_dev/theme/soiree.png"
    },
]


export const TripInfoForm = ({ control }: { control: Control<Trip> }) => {



    const { field: { value: theme, onChange: setTheme } } = useController({
        control,
        name: "image",
        defaultValue: themes[0]?.uri
    })


    return (
        <View className="gap-5">
            <View>
                <Text className="font-bold text-sm ml-3 dark:text-white">Nom*</Text>
                <FormText control={control}
                    name="name"
                    rules={{
                        required: "Le nom de l'escapade est requis.",
                        maxLength: {
                            value: 50,
                            message: "Le nom de l'escapade ne doit pas dépasser 50 caractères."
                        }
                    }}
                    placeholder="Nom de l&apos;escapade"
                />
            </View>
            <View>
                <Text className="font-bold text-sm ml-3 dark:text-white">
                    Description
                </Text>
                <FormTextArea
                    control={control}
                    name="description"
                    placeholder="Description de l&apos;escapade afin d'attirer le margoulin"
                    rules={{
                        maxLength: {
                            value: 500,
                            message: "La description ne doit pas dépasser 500 caractères."
                        }
                    }}
                />
            </View>


            <View className="border-t border-night/10 dark:border-white/10">
                <Text className="font-bold text-sm ml-2 dark:text-white">
                    Thème
                </Text>
                <View className="flex  flex-row flex-wrap gap-2 items-center justify-evenly">
                    {themes.map((item, index) => (
                        <Pressable
                            key={index}
                            onPress={() => {
                                setTheme(item.uri);
                            }}
                            // Bordure toujours posée (transparente si non sélectionnée) :
                            // pas de saut de taille entre les états.
                            className={`p-1 rounded-xl border-2 ${item.uri === theme ? "border-amber bg-amber/10" : "border-transparent"}`}
                        >
                            <Image
                                style={{
                                    // ...styles.image,
                                    width: 75,
                                    height: 100,
                                    borderRadius: 10
                                }}
                                source={item.uri}
                                contentFit="cover"
                                transition={1000} />
                        </Pressable>
                    ))}
                </View>
            </View>

        </View>
    )

}
