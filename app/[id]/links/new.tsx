import LinkForm, { type LinkFormValues } from "@/components/links/LinkForm";
import { Button } from "@/components/ui/Button";
import { useTrip } from "@/context/TripContext";
import { usePostLink } from "@/hooks/api/useLinks";
import { isLinkPreviewSubmissionBlocked } from "@/lib/linkPreview";
import { useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { View } from "react-native";




export default function NewLink() {

    const { trip } = useTrip();
    const { control, handleSubmit } = useForm<LinkFormValues>();

    const router = useRouter();

    const postLink = usePostLink(trip?._id);
    const [isPreviewPending, setIsPreviewPending] = useState(false);
    const previewPendingRef = useRef(false);
    const isSubmittingRef = useRef(false);
    const isSubmitBlocked = isLinkPreviewSubmissionBlocked({
        isPreviewPending,
        isSubmitting: postLink.isPending,
    });

    const handlePreviewPendingChange = useCallback((isPending: boolean) => {
        previewPendingRef.current = isPending;
        setIsPreviewPending(isPending);
    }, []);

    const onSubmit = async (data: LinkFormValues) => {
        // Garde synchrone sur refs : l'isPending de React Query ne commit qu'au
        // render suivant, un second appui dans cette fenêtre passerait sinon.
        if (isLinkPreviewSubmissionBlocked({
            isPreviewPending: previewPendingRef.current,
            isSubmitting: isSubmittingRef.current || postLink.isPending,
        }))
            return;

        isSubmittingRef.current = true;
        try {
            // L'assainissement de l'URL (forme canonique, jamais trackée Awin)
            // est garanti par la mutation — point unique, cf. hooks/api/useLinks.
            await postLink.mutateAsync(data);
            router.dismissTo({
                pathname: "/[id]/links",
                params: {
                    id: trip._id
                }
            })
        } catch {
            // Toast déjà porté par l'intercepteur Axios.
        } finally {
            isSubmittingRef.current = false;
        }
    };

    return (
        <View className="flex-1 bg-mist dark:bg-ink">
            <View className="m-4">
                <LinkForm control={control} onPendingChange={handlePreviewPendingChange} />
                <View className="mt-6">
                    <Button
                        title="Ajouter"
                        onPress={() => {
                            void handleSubmit(onSubmit)();
                        }}
                        isLoading={postLink.isPending || isPreviewPending}
                        disabled={isSubmitBlocked}
                        variant="contained"
                        className="w-full"
                    />
                </View>

            </View>
        </View>
    )
}
