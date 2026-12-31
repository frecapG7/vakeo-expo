import { v3Path } from "@/lib/api-v3";
import type { ConsentPayload } from "@/lib/consent";
import axios from "@/lib/axios";
import { Trip, TripUser } from "@/types/models";
import { Dashboard } from "@/types/responses";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// --- Création v3 (Phase 4) ---
// POST /v3/trips : la réponse n'est plus un Trip complet — encodedId (à stocker tel quel,
// jamais construit côté front), seats créés, et credentials du créateur (seat token).
export interface PostTripResponse {
  encodedId: string,
  seats?: unknown,
  credentials: { _id: string, name: string, token: string }
}

/**
 * Corps du POST /v3/trips. `consent` voyage à côté du trip et le back l'enregistre
 * sur le siège du créateur, dans l'écriture qui le crée. Il refuse (400) un
 * `consent` posé sur une entrée de `users` : l'accord appartient au titulaire du
 * siège, pas à qui le crée.
 */
export type PostTripInput = Omit<Trip, '_id'> & { consent?: ConsentPayload };

// Limite connue (revue indépendante, constat Mineur) : un éventuel
// stops[].accommodation.url embarqué dans ces payloads (POST comme PUT)
// n'est PAS assaini ici — le chemin embed est couvert par useTripStop
// (POST/PUT /stops). Aucun appelant n'envoie de stops embarqués à la
// création/édition de voyage aujourd'hui (setup-users.tsx n'envoie que
// name/image/users/consent). À couvrir si l'API vient à les accepter.
const postTrip = async (trip: PostTripInput): Promise<PostTripResponse> => {
  const response = await axios.post(v3Path("/trips"), trip);
  return response?.data;
};

export const usePostTrip = () => {
  return useMutation<PostTripResponse, Error, PostTripInput>({
    mutationFn: (data) => postTrip(data),
  });
};

const getTrip = async (tripId: string, params?: any): Promise<Trip> => {
  const response = await axios.get(v3Path(`/trips/${tripId}`), {
    params
  });
  return {
    ...response.data,
    _id: tripId, // Temporary edit to
    encodedId: tripId,
  };
};

export const useGetTrip = (tripId: any, includeStops?: boolean, options?: any) => {
  return useQuery<Trip>({
    queryKey: ["trips", tripId, { includeStops: !!includeStops }],
    queryFn: () => getTrip(tripId, {
      ...(!!includeStops && { includeStops: "true" })
    }),
    enabled: !!tripId,
    ...options
  });
};

const updateTrip = async (tripId: any, data: Trip): Promise<Trip> => {
  const response = await axios.put(v3Path(`/trips/${tripId}`), data);
  return response.data;
}

export const useUpdateTrip = (tripId: any) => {
  const queryClient = useQueryClient();
  return useMutation<Trip, Error, Trip>({
    mutationFn: (data) => updateTrip(tripId, data),
    onSuccess: async (data) => await queryClient.invalidateQueries({ queryKey: ["trips"] })
  })
}

const createTripUser = async (tripId: string, data: Pick<TripUser, "name">): Promise<TripUser> => {
  const response = await axios.post(v3Path(`/trips/${tripId}/users`), data);
  return response.data;
}

export const useCreateTripUser = (tripId: string) => {
  return useMutation<TripUser, Error, Pick<TripUser, "name">>({
    mutationFn: (data) => createTripUser(tripId, data),
  });
}

const getTripUser = async (tripId: string, userId?: string): Promise<TripUser> => {
  // v3 : l'URL garde le raw ObjectId du TripUser (Q2) ; le header x-user-token vient de l'interceptor.
  const response = await axios.get(v3Path(`/trips/${tripId}/users/${userId}`));
  return response.data;
}

export const useGetTripUser = (tripId: string, userId?: string, options?: any) => {
  return useQuery<TripUser>({
    queryKey: ["trips", tripId, "users", userId],
    queryFn: () => getTripUser(tripId, userId),
    enabled: !!userId,
    ...options
  })
}

const updateTripUser = async (tripId: string, userId: string, data: TripUser) => {
  const response = await axios.put(v3Path(`/trips/${tripId}/users/${userId}`), data);
  return response.data;
}

export const useUpdateTripUser = (tripId: string, userId: string) => {
  const queryClient = useQueryClient();
  return useMutation<TripUser, Error, TripUser>({
    mutationFn: (data) => updateTripUser(tripId, userId, data),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["trips", tripId] });
      await queryClient.setQueryData(["trips", tripId, "users", userId], data);
    }
  })
}

// --- Share v3 ---
// POST /v3/trips/:id/share -> { value, type: "joinToken" } (403 si non-membre).
// NB : un POST part a chaque montage de l'ecran de partage - idempotence cote backend a confirmer (Q4).
export interface ShareTripResponse {
  value: string,
  type: "joinToken"
}

const shareTrip = async (id: any): Promise<ShareTripResponse> => {
  const response = await axios.post(v3Path(`/trips/${id}/share`));
  return response.data;
}

export const useShareTrip = (id: string) => {
  return useQuery<ShareTripResponse>({ 
    queryKey: ["trips", id, "share"],
    queryFn: () => shareTrip(id),
    enabled: !!id,
    // Q4 (idempotence backend non confirmée) : un seul POST par session et par trip.
    // Chaque montage mintait un token neuf (le lien déjà partagé changeait sous les
    // pieds de l'utilisateur) ; l'invalidation globale des mutations storage ne
    // re-déclenche plus le POST non plus. NB : un restart remint quand même —
    // la vraie fix (cacher le token) est côté serveur.
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnMount: false
  });
}



// --- Leave v3 (anticipé depuis le flow join « changement de siège » ; UI dédiée en Phase 6) ---
// POST /v3/trips/:tripId/leave : libère le siège et invalide le token (204).
// Le token part via l'interceptor (lu dans MMKV au moment de la requête).
// L'identifiant passe au mutate, pas au hook : le caller peut monter avant la
// résolution du trip. Le caller purge le stockage APRÈS le leave (204).
const leaveTrip = async (tripId: string): Promise<void> => {
    await axios.post(v3Path(`/trips/${tripId}/leave`));
}

export const useLeaveTrip = () => {
    return useMutation<void, Error, string>({
        mutationFn: (tripId) => leaveTrip(tripId)
    });
}

const getDashboard = async (tripId: string): Promise<Dashboard> => {
  const response = await axios.get(v3Path(`/trips/${tripId}/dashboard`));
  return response.data;
}



export const useGetDashboard = (tripId: string, userId?: string, enabled?: boolean) => {
  return useQuery<Dashboard>({
    queryKey: ["trips", tripId, "dashboard", userId ?? null],
    queryFn: () => getDashboard(tripId),
    enabled
  })
}


// --- Hydrate batch v3 (remplace GET /trips?ids= pour la home) ---
// POST /v3/trips/batch : credentials par item (identité v3 = seat token), pas de header global.
// Max 30 entrées par appel → pavage ; trips invisibles omis silencieusement (privé sans token
// valide, supprimé) → ne PAS déduire d'erreur d'un trip manquant, et ne pas zipper par position.

export interface BatchTripInput {
  /** encodedId v3 du trip (clé MMKV locale). */
  id: string,
  /** Seat token du trip (optionnel — requis pour les trips privés). */
  token?: string
}

export interface BatchTrip {
  /** encodedId v3 du trip (ajouté par le backend 2026-09-29) — clé de réconciliation
   *  avec le stockage local (navigation, keyExtractor). */
  encodedId: string,
  name: string,
  image?: string | null,
  startDate?: string,
  endDate?: string,
  createdAt: string,
  isPrivate: boolean,
  users: { _id: string, name: string, avatar?: string }[]
}

const BATCH_MAX_TRIPS = 30;

const batchTrips = async (trips: BatchTripInput[]): Promise<BatchTrip[]> => {
  const chunks: BatchTripInput[][] = [];
  for (let i = 0; i < trips.length; i += BATCH_MAX_TRIPS)
    chunks.push(trips.slice(i, i + BATCH_MAX_TRIPS));

  const pages = await Promise.all(chunks.map(chunk =>
    axios.post(v3Path("/trips/batch"), { trips: chunk })
      .then(response => response?.data?.trips ?? [])
  ));

  return pages.flat();
}

export const useBatchTrips = (trips: BatchTripInput[]) => {
  return useQuery<BatchTrip[], Error>({
    queryKey: ["trips", "batch", trips],
    queryFn: () => batchTrips(trips),
    enabled: trips.length > 0
  });
}
