import axios from "@/lib/axios";
import { v3Path } from "@/lib/api-v3";
import { Event } from "@/types/models";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

interface IParams {
    cursor: string,
    limit: number,
    type?: string
}

interface IPage {
    nextCursor: string,
    totalResults: number,
    events: Event[]
}

const search = async (tripId: string, params?: IParams): Promise<IPage> => {
    const response = await axios.get(v3Path(`/trips/${tripId}/events`), {
        params
    });
    return response.data;
}

export const useGetEvents = (tripId: string, params?: any, options?: any) => {
    return useInfiniteQuery<IPage, Error>({
        queryKey: ["trips", tripId, "events", params],
        queryFn: ({ pageParam }) => search(tripId, {
            cursor: String(pageParam),
            limit: params?.limit || 25,
            ...params
        }),
        initialPageParam: "",
        getNextPageParam: (lastPage) => lastPage?.nextCursor,
        enabled: !!tripId,
        ...options
    });
}


const postEvent = async (tripId: string, data: Omit<Event, '_id'>): Promise<Event> => {
    const response = await axios.post(v3Path(`/trips/${tripId}/events`), data);
    return response.data;
}


export const usePostEvent = (tripId: string | any) => {
    const queryClient = useQueryClient();
    return useMutation<Event, Error, Omit<Event, "_id">>({
        mutationFn: (data) => postEvent(tripId, data),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["trips", tripId, "events"] })
    })
}


const getEvent = async (tripId: string, eventId: string): Promise<Event> => {
    const response = await axios.get(v3Path(`/trips/${tripId}/events/${eventId}`));
    return response.data;
}

export const useGetEvent = (tripId: any, eventId: any) => {
    return useQuery<Event>({
        queryKey: ["trips", tripId, "events", eventId],
        queryFn: () => getEvent(tripId, eventId),
        enabled: (!!tripId && !!eventId)
    })
}


const updateEvent = async (tripId: string, eventId: string, data: Event): Promise<Event> => {
    // messageCount / goodsCount sont calculés à la lecture par l'API : jamais dans le body d'écriture.
    const { messageCount, goodsCount, ...payload } = data;
    const response = await axios.put(v3Path(`/trips/${tripId}/events/${eventId}`), payload);
    return response.data;
}

export const useUpdateEvent = (tripId: any, eventId: any) => {
    const queryClient = useQueryClient();
    return useMutation<Event, Error, Event>({
        mutationFn: (data) => updateEvent(tripId, eventId, data),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["trips", tripId, "events"] });
        }
    })
}




const deleteEvent = async (tripId: string, eventId: string): Promise<void> => {
    await axios.delete(v3Path(`/trips/${tripId}/events/${eventId}`));
}

export const useDeleteEvent = (tripId: any, eventId: any) => {
    const queryClient = useQueryClient();
    return useMutation<void, Error, void>({
        mutationFn: () => deleteEvent(tripId, eventId),
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ["trips", tripId, "events"] });
            await queryClient.invalidateQueries({ queryKey: ["trips", tripId, "dashboard"] });
        }
    })
}
