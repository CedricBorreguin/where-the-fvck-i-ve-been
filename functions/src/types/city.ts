export interface City {
    id: string;
    town: string | null;
    countryCode: string;
    municipalityId: string | null;
}

export interface Coordinates {
    latitude: number;
    longitude: number;
}

export interface GeocodeResult {
    placeId: string;
    types?: string[];
    location?: Coordinates;
    addressComponents?: Array<{
        longText: string;
        shortText: string;
        types?: string[];
    }>;
}

export interface Bucket {
    entries: {
        [suffix: string]: GeocodeResult[];
    };
}
