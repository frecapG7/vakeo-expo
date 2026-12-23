import { v3Path } from "@/lib/api-v3";
import { canonicalizeAffiliateUrl } from "@/lib/awin";
import axios from "@/lib/axios";
import { Poll, PollOption, PollType } from "@/types/models";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";


interface IParams {
    cursor?: string,
    limit?: number,
    type?: PollType,
    excludeClosed?: boolean,
    excludeSelectedBy?: string
}

interface IPage {
    nextCursor: string,
    prevCursor: string,
    totalResults: number,
    polls: Poll[]
}



// Brouillon de creation : question + reglages + options sans champs serveur (_id, selectedBy, percent).
export interface PollInput {
    question: string;
    type: string;
    isSingleAnswer: boolean;
    isAnonymous: boolean;
    options: Record<string, unknown>[];
    stop?: string;
}

// Point d'assainissement unique des URLs d'options : quelle que soit la voie
// d'écriture (création ou ajout d'option, tout type de sondage), une url
// textuelle part en persistance sous sa forme canonique — jamais trackée
// (Awin). Une url absente ou non textuelle reste absente : pas de coercition
// en chaîne vide, les deux voies d'écriture restent cohérentes.
const sanitizeOptionUrls = (options: any[]): any[] =>
    options.map(option => ({
        ...option,
        ...(option && typeof option.url === "string" ? { url: canonicalizeAffiliateUrl(option.url) } : {})
    }));

const postPoll = async (tripId: any, data: PollInput): Promise<Poll> => {

    // L'absence de la clé est préservée : `options` n'est présent dans le
    // payload que si l'appelant l'a fourni — un [] explicite pourrait être
    // lu par le serveur comme une instruction de remplacement. Garde
    // Array.isArray : écarte aussi null et les non-tableaux. Défensif :
    // l'interface déclare options requis et les appelants typés le
    // fournissent toujours (revue indépendante, constat Mineur).
    const { options, ...rest } = data;
    const response = await axios.post(v3Path(`/trips/${tripId}/polls`), {
        ...rest,
        ...(Array.isArray(options) ? { options: sanitizeOptionUrls(options) } : {})
    });
    return response.data;
}

export const usePostPoll = (tripId: any) => {
    const queryClient = useQueryClient();
    return useMutation<Poll, Error, PollInput>({
        mutationFn: (data) => postPoll(tripId, data),
        onSuccess: async (data: Poll) => {
            queryClient.setQueryData(["trips", tripId, "polls", data._id], data);
            await queryClient.invalidateQueries({
                queryKey: ["trips", tripId]
            });
        }
    })
}

interface UpdatePollPayload {
    newOptions: PollOption[];
}

const updatePoll = async (tripId: string, pollId: string, data: UpdatePollPayload): Promise<Poll> => {
    // Les autres champs passent avec la requête (aucun droppé) et l'absence
    // de la clé est préservée : `newOptions` n'est présent que si l'appelant
    // l'a fourni — un [] explicite pourrait être lu par le serveur comme une
    // instruction de remplacement. Garde Array.isArray : écarte aussi null
    // et les non-tableaux. Défensif : l'interface déclare newOptions requis
    // et l'appelant typé le fournit toujours (revue indépendante, constat
    // Mineur).
    const { newOptions, ...rest } = data;
    const response = await axios.put(v3Path(`/trips/${tripId}/polls/${pollId}`), {
        ...rest,
        ...(Array.isArray(newOptions) ? { newOptions: sanitizeOptionUrls(newOptions) } : {})
    });
    return response.data;
}

export const usePutPoll = (tripId: string, pollId: string) => {
    const queryClient = useQueryClient();
    return useMutation<Poll, Error, UpdatePollPayload>({
        mutationFn: (data) => updatePoll(tripId, pollId, data),
        onSuccess: async (data: Poll) => {
            // 1. Set the updated poll data (immediate update, no flicker)
            queryClient.setQueryData(
                ["trips", tripId, "polls", pollId],
                data
            );
            // 2. Invalidate polls (list + related data)
            await queryClient.invalidateQueries({
                queryKey: ["trips", tripId, "polls"]
            });
        }
    })
}



const getPolls = async (tripId: any, params?: IParams) => {
    const response = await axios.get(v3Path(`/trips/${tripId}/polls`), {
        params: {
            ...params,
            limit: params?.limit || 25
        }
    });
    return response.data;
}

export const useGetPolls = (tripId: any, params?: IParams) => {

    return useQuery<IPage, Error>({
        queryKey: ["trips", tripId, "polls", params],
        queryFn: () => getPolls(tripId, params),
        enabled: !!tripId
    });
}


const getPoll = async (tripId: any, pollId: any): Promise<Poll> => {
    const response = await axios.get(v3Path(`/trips/${tripId}/polls/${pollId}`));
    return response.data;
}


export const useGetPoll = (tripId: any, pollId: any) => {
    return useQuery({
        queryKey: ["trips", tripId, "polls", pollId],
        queryFn: () => getPoll(tripId, pollId),
        enabled: !!tripId && !!pollId
    });
}



const votePoll = async (tripId: any, pollId: any, data: any): Promise<Poll> => {
    const response = await axios.patch(v3Path(`/trips/${tripId}/polls/${pollId}/vote`), data);
    return response.data;

}


export const useVotePoll = (tripId: string, pollId: string) => {
    const queryClient = useQueryClient();
    return useMutation<any, Error, any>({
        mutationFn: (data) => votePoll(tripId, pollId, data),
        onSuccess: async (data) => {
            queryClient.setQueryData(["trips", tripId, "polls", pollId], data)
            await queryClient.invalidateQueries({
                queryKey: ["trips", tripId, "polls"]
            });
            // Stops : la liste embarque des polls (hasSelected) — rafraîchir le badge de la page étapes.
            await queryClient.invalidateQueries({
                queryKey: ["trips", tripId, "stops"]
            });
        }
    });
}

const unvotePoll = async (tripId: string, pollId: string, optionId: string): Promise<Poll> => {
    const response = await axios.delete(v3Path(`/trips/${tripId}/polls/${pollId}/vote/${optionId}`));
    return response.data;
}


export const useUnvotePoll = (tripId: string, pollId: string) => {
    const queryClient = useQueryClient();
    return useMutation<Poll, Error, any>({
        mutationFn: ({ option }) => unvotePoll(tripId, pollId, option),
        onSuccess: async (data) => {
            queryClient.setQueryData(["trips", tripId, "polls", pollId], data)
            await queryClient.invalidateQueries({
                queryKey: ["trips", tripId, "polls"]
            });
            // Stops : la liste embarque des polls (hasSelected) — rafraîchir le badge de la page étapes.
            await queryClient.invalidateQueries({
                queryKey: ["trips", tripId, "stops"]
            });
        }
    });
}
