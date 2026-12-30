import { usePostLinkPreview } from '@/hooks/api/useLinkPreview';
import {
    createLinkPreviewRequestGuard,
    isValidLinkPreviewInput,
    resolveLinkPreviewPayload,
} from '@/lib/linkPreview';
import { Link } from '@/types/models';
import { Image } from 'expo-image';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Control, useController } from 'react-hook-form';
import { Text, View } from 'react-native';
import Animated, { BounceInRight } from 'react-native-reanimated';
import { FormLink } from '../form/FormLink';
import { FormText } from '../form/FormText';
import { FormTextArea } from '../form/FormTextArea';


export type LinkFormValues = Omit<Link, "_id">;

interface LinkFormProps {
    control: Control<LinkFormValues>
    onPendingChange?: (isPending: boolean) => void;
}

interface PendingLinkPreviewPaste {
    url: string;
    resolve: (success: boolean) => void;
}

export default function LinkForm({
    control,
    onPendingChange,
}: LinkFormProps) {

    const { mutateAsync: postLinkPreview } = usePostLinkPreview();
    const [requestGuard] = useState(createLinkPreviewRequestGuard);
    const skipPreviewUrlRef = useRef<string | null>(null);
    const pendingPasteRef = useRef<PendingLinkPreviewPaste | null>(null);
    const { field: { value: url, onChange: setUrl } } = useController({
        control,
        name: "url"
    });

    const { field: { onChange: setTitle } } = useController({
        control,
        name: "title"
    });

    const { field: { onChange: setDescription } } = useController({
        control,
        name: "description"
    });

    const { field: { value: icon, onChange: setIcon } } = useController({
        control,
        name: "icon"
    });

    const { field: { onChange: setImage } } = useController({
        control,
        name: "image"
    });

    const settlePendingPaste = useCallback((targetUrl: string, success: boolean) => {
        const pending = pendingPasteRef.current;
        if (pending?.url !== targetUrl)
            return;

        pendingPasteRef.current = null;
        pending.resolve(success);
    }, []);

    const handlePaste = useCallback((pastedUrl: string): Promise<boolean> => {
        pendingPasteRef.current?.resolve(false);

        // URL identique à la valeur suivie par l'effet : onChange ne la modifie
        // pas, l'effet ne se relance pas et personne ne résoudrait cette promesse.
        // Le lien est déjà dans le champ : on confirme le collage directement.
        if (pastedUrl === url)
            return Promise.resolve(true);

        // FormLink vient de changer l'URL : l'effet existant porte la preview.
        // Son settlement résout ce callback afin de conditionner le toast de collage.
        return new Promise((resolve) => {
            pendingPasteRef.current = { url: pastedUrl, resolve };
        });
    }, [url]);

    // Auto-fetch preview when URL changes. La garde locale invalide aussi les
    // réponses parties avant un clear, une URL invalide ou le démontage.
    useEffect(() => {
        const requestId = requestGuard.begin();
        onPendingChange?.(false);

        // L'URL canonique écrite après une réponse ne doit pas relancer la preview.
        if (skipPreviewUrlRef.current === url) {
            skipPreviewUrlRef.current = null;
            return () => requestGuard.invalidate();
        }

        if (!url) {
            skipPreviewUrlRef.current = null;
            settlePendingPaste(url, false);
            setIcon("");
            setTitle("");
            setDescription("");
            setImage("");
            return () => requestGuard.invalidate();
        }

        if (!isValidLinkPreviewInput(url)) {
            skipPreviewUrlRef.current = null;
            settlePendingPaste(url, false);
            return () => requestGuard.invalidate();
        }

        // Inclut le debounce dans le pending remonté au CTA parent.
        onPendingChange?.(true);
        let previewSucceeded = false;
        const debounceTimer = setTimeout(() => {
            const fetchPreview = async () => {
                try {
                    const payload = await resolveLinkPreviewPayload(
                        postLinkPreview(url),
                        requestGuard,
                        requestId
                    );
                    if (!payload)
                        return;

                    if (payload.url !== url)
                        skipPreviewUrlRef.current = payload.url;
                    setUrl(payload.url);
                    setTitle(payload.title);
                    setDescription(payload.description);
                    setImage(payload.image);
                    setIcon(payload.icon);
                    previewSucceeded = true;
                } catch {
                    // L'intercepteur Axios affiche les erreurs HTTP/réseau. La
                    // saisie et les métadonnées déjà présentes sont conservées.
                } finally {
                    if (requestGuard.isCurrent(requestId)) {
                        onPendingChange?.(false);
                        settlePendingPaste(url, previewSucceeded);
                    }
                }
            };
            void fetchPreview();
        }, 500);

        return () => {
            clearTimeout(debounceTimer);
            requestGuard.invalidate();
            settlePendingPaste(url, false);
            onPendingChange?.(false);
        };
    }, [
        url,
        requestGuard,
        postLinkPreview,
        setUrl,
        setTitle,
        setDescription,
        setImage,
        setIcon,
        onPendingChange,
        settlePendingPaste,
    ]);

    return (
        <View className="w-full">

            <View className="gap-4">
                <View className="gap-1">
                    <Text className='font-bold ml-2 text-night dark:text-white text-sm'>
                        URL*
                    </Text>
                    <View className="flex-row items-center gap-2 ">
                        {icon && (
                            <Animated.View entering={BounceInRight} className="bg-mist dark:bg-white/10 rounded-lg p-1">
                                <Image source={{ uri: icon }} style={{ width: 28, height: 28 }} contentFit="cover" />
                            </Animated.View>
                        )}
                        <View className="flex-1">
                            <FormLink
                                control={control}
                                name="url"
                                placeholder="https://splitwise.com/..."
                                required
                                pattern={/^https?:\/\/\S+$/i}
                                validate={isValidLinkPreviewInput}
                                onPaste={handlePaste}
                            />
                        </View>
                    </View>
                </View>

                <View className="gap-1">
                    <Text className='font-bold ml-2 text-night dark:text-white text-sm'>
                        Titre*
                    </Text>
                    <FormText
                        control={control}
                        name="title"
                        placeholder="Splitwise"
                        rules={{
                            required: true
                        }}
                    />
                </View>

                <View className="gap-1">
                    <Text className='font-bold ml-2 text-night dark:text-white text-sm'>
                        Description
                    </Text>
                    <FormTextArea
                        control={control}
                        name="description"
                        placeholder="Description du lien"
                    />
                </View>

            </View>
        </View>
    );
}
