import { useEffect, useState, useSyncExternalStore } from "react";
import {
    createLinkPreviewController,
    type LinkPreviewController,
    type LinkPreviewState,
} from "./linkPreviewController";

export interface UsePostLinkPreviewResult extends LinkPreviewState {
    mutateAsync: LinkPreviewController["mutateAsync"];
}

/** API limitée : pas d'objet useMutation brut ni de double compatibilité. */
export const usePostLinkPreview = (): UsePostLinkPreviewResult => {
    const [controller] = useState(() => createLinkPreviewController());
    const state = useSyncExternalStore(
        controller.subscribe,
        controller.getState,
        controller.getState
    );

    useEffect(() => () => controller.invalidate(), [controller]);

    return {
        ...state,
        mutateAsync: controller.mutateAsync,
    };
};
