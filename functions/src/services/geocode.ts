import * as logger from "firebase-functions/logger";
import * as geohash from "ngeohash";
import { City, Coordinates, GeocodeResult } from "../types/city";
import { distanceKm } from "../utils/distance";
import { getArea } from "../utils/geohash";

const GEOCODE_URL = "https://geocode.googleapis.com/v4/geocode/location";
const FIELD_MASK = "results.placeId,results.types,results.addressComponents,results.location";
const REQUEST_INTERVAL_MS = 50;
const MAX_MAIN_CITY_KM = 30;

// What people call "the city" sits at a different level in each country. The first level found is used.
const URBAN_LEVELS = ["locality", "postal_town"];
const MUNICIPALITY_LEVEL = "administrative_area_level_2";
const REGION_LEVEL = "administrative_area_level_1";
const CITY_LEVELS = [...URBAN_LEVELS, MUNICIPALITY_LEVEL, REGION_LEVEL];
const COUNTRY_LEVEL = "country";
const INFORMAL_AREA = "colloquial_area";
const STORED_LEVELS = [...CITY_LEVELS, COUNTRY_LEVEL];
const AIRPORT_NAME = /airport|aeropuerto|aeroporto|aéroport|flughafen/i;

function findComponent(result: GeocodeResult, level: string) {
    return result.addressComponents?.find((component) => component.types?.includes(level));
}

// Google lists some airports as towns, such as "Aeropuerto Internacional de Monterrey", which is in Apodaca.
function isPlaceAt(result: GeocodeResult, level: string) {
    if (!result.types?.includes(level)) return false;
    return !AIRPORT_NAME.test(findComponent(result, level)?.longText ?? "");
}

// Google lists the narrowest first: Shibuya before Tokyo, Bondi Beach before Sydney.
function findWidestResult(results: GeocodeResult[], level: string) {
    return results.filter((result) => isPlaceAt(result, level)).pop();
}

// Google can describe an informal area instead of naming it: Tokyo's 23 wards come back as "ciudad de Tokio".
// When the description holds its region's name, that name is the one people use.
function findTownName(result: GeocodeResult, level: string) {
    const town = findComponent(result, level)?.longText;
    const region = findComponent(result, REGION_LEVEL)?.longText;
    if (!town || !region || !result.types?.includes(INFORMAL_AREA)) return town;
    return town.includes(region) ? region : town;
}

export function findCity(results: GeocodeResult[]): City | null {
    const countryCode = results
        .map((result) => findComponent(result, COUNTRY_LEVEL)?.shortText)
        .find((code) => code !== undefined);
    if (!countryCode) return null;

    const municipalityId = findWidestResult(results, MUNICIPALITY_LEVEL)?.placeId ?? null;
    for (const level of CITY_LEVELS) {
        const result = findWidestResult(results, level);
        const town = result && findTownName(result, level);
        if (result && town) return { id: result.placeId, town, countryCode, municipalityId };
    }

    return { id: countryCode, town: null, countryCode, municipalityId };
}

async function reverseGeocode(
    { latitude, longitude }: Coordinates,
    language: string,
    apiKey: string
): Promise<GeocodeResult[]> {
    const response = await fetch(
        `${GEOCODE_URL}/${latitude},${longitude}?languageCode=${language}`,
        { headers: { "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": FIELD_MASK } }
    );
    if (!response.ok) {
        throw new Error(`Geocoding failed with ${response.status}: ${await response.text()}`);
    }

    const { results = [] } = (await response.json()) as { results?: GeocodeResult[] };
    return results.filter((result) => result.types?.some((type) => STORED_LEVELS.includes(type)));
}

const isUrban = (result: GeocodeResult) => URBAN_LEVELS.some((level) => isPlaceAt(result, level));

// An airport or a highway stop is in no city, only in a municipality. People still count it as its main city:
// Cancún's airport is in the municipality of Benito Juárez.
async function findMainCity(
    point: Coordinates,
    results: GeocodeResult[],
    language: string,
    apiKey: string
): Promise<GeocodeResult[]> {
    const municipality = findWidestResult(results, MUNICIPALITY_LEVEL);
    if (!municipality?.location || distanceKm(point, municipality.location) > MAX_MAIN_CITY_KM) {
        return [];
    }

    const centerResults = await reverseGeocode(municipality.location, language, apiKey);
    const isSameMunicipality =
        findWidestResult(centerResults, MUNICIPALITY_LEVEL)?.placeId === municipality.placeId;
    return isSameMunicipality ? centerResults.filter(isUrban) : [];
}

async function geocodePoint(
    point: Coordinates,
    language: string,
    apiKey: string
): Promise<GeocodeResult[]> {
    const results = await reverseGeocode(point, language, apiKey);
    if (results.some(isUrban)) return results;
    return [...results, ...(await findMainCity(point, results, language, apiKey))];
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function reverseGeocodeAreas(
    points: string[],
    language: string,
    apiKey: string
): Promise<Map<string, GeocodeResult[]>> {
    const resultsByArea = new Map<string, GeocodeResult[]>();
    for (const point of points) {
        try {
            const { latitude, longitude } = geohash.decode(point);
            const results = await geocodePoint({ latitude, longitude }, language, apiKey);
            resultsByArea.set(getArea(point), results);
        } catch (error) {
            logger.error(error);
        }
        await delay(REQUEST_INTERVAL_MS);
    }
    return resultsByArea;
}
