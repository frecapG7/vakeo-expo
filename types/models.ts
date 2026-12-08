import type { ConsentPayload } from "@/lib/consent";

export interface Location {
    coordinates: [number, number],
    displayName: string,
    provider?: string
}

export interface Link {
    _id: string,
    image: string,
    icon: string,
    url: string,
    title: string,
    description ?: string,
    type?: string
}


export interface TripStop {
    _id: string,
    name: string,
    location?: Location,
    accommodation?: Link,
    polls?: Poll[],
    createdBy: TripUser,
    modifiedBy?: TripUser
}

export interface Trip {
    _id: string,
    image: string,
    users: TripUser[],
    name: string,
    description?: string,
    startDate?: Date | string,
    endDate?: Date | string,
    location?: Location, // marked as deprecated
    stops?: TripStop[]
    isPrivate?: boolean
}

export interface TripUser {
    _id: string,
    name: string,
    avatar?: string,
    restrictions?: string[],
    /** Siège déjà réclamé (marqueur v3 du GET /trips) — grisé dans le sélecteur de siège. */
    claimed?: boolean,
    /**
     * Consentements RGPD enregistrés sur le siège, un par scope. Absent = « jamais
     * demandé » ; `revokedAt` renseigné = accord retiré (cf. `lib/consent.ts`).
     */
    consent?: ConsentPayload
}


export type EventType = "MEAL" | "RESTAURANT" | "SPORT" | "PARTY" | "TRANSPORT" | "EXCURSION" | "ACTIVITY" | "OTHER";


/** Liste de course d'un event : `missing` = articles restant à acheter. */
export interface EventGoodsCount {
    total: number,
    missing: number
}

export interface Event {
    _id: string,
    startDate?: Date | string,
    endDate?: Date | string,
    name: string,
    attendees?: TripUser[],
    owners?: TripUser[],
    trip: string,
    details?: string,
    type: EventType | string,
    /** Messages rattachés à l'event — le canal général n'est jamais compté. */
    messageCount?: number,
    goodsCount?: EventGoodsCount
}


export interface Good {
    _id: string,
    name: string,
    quantity?: string,
    quantityNumber ?: number,
    unit ?: string,
    createdBy: TripUser,
    event?: Event,
    checked: boolean
    trip: string
}





export type PollType = "DatesPoll" | "HousingPoll" | "OtherPoll";

// Base option interface with common fields
export interface PollOption {
    _id: string;
    selectedBy: TripUser[];
    percent: number;
}

// Specific option types
export interface DatePollOption extends PollOption {
    startDate: Date;
    endDate: Date;
}

export interface HousingPollOption extends PollOption {
    image: string;
    icon: string;
    url: string;
    title: string;
}

export interface OtherPollOption extends PollOption {
    value: string;
}


// Base interface for shared poll fields (without discriminator)
export interface BasePoll {
    _id: string;
    question: string;
    trip: string;
    createdBy?: TripUser;
    isSingleAnswer: boolean;
    isAnonymous: boolean;
    isClosed: boolean;
    hasSelected: TripUser[];
    createdAt: Date;
    options: PollOption[];
}

// Concrete poll types with literal type discriminators
export interface DatesPoll extends BasePoll {
    type: "DatesPoll";
    options: DatePollOption[];
}

export interface HousingPoll extends BasePoll {
    type: "HousingPoll";
    options: HousingPollOption[];
}

export interface OtherPoll extends BasePoll {
    type: "OtherPoll";
    options: OtherPollOption[];
}

// Poll is now a discriminated union
export type Poll = DatesPoll | HousingPoll | OtherPoll;



