import * as geohash from "ngeohash";
import airports from "../data/airports.json";
import { POINT_LENGTH } from "../config/constants";
import { Coordinates } from "../types/city";
import { distanceKm } from "../utils/distance";

const AIRPORT_RADIUS_KM = 4;

// Rows are [airport latitude, airport longitude, city latitude, city longitude]; see scripts/build-airports.mjs.
const AIRPORTS = airports as [number, number, number, number][];

function findServedCity(point: Coordinates): Coordinates | null {
    let served: Coordinates | null = null;
    let nearestKm = AIRPORT_RADIUS_KM;
    for (const [latitude, longitude, cityLatitude, cityLongitude] of AIRPORTS) {
        if (Math.abs(latitude - point.latitude) > 0.1) continue;
        const km = distanceKm(point, { latitude, longitude });
        if (km <= nearestKm) {
            served = { latitude: cityLatitude, longitude: cityLongitude };
            nearestKm = km;
        }
    }
    return served;
}

// An airport counts as the city it serves, not the town it sits in: Monterrey's airport is in Apodaca.
export function toServedCityPoint(point: string): string {
    const { latitude, longitude } = geohash.decode(point);
    const city = findServedCity({ latitude, longitude });
    return city ? geohash.encode(city.latitude, city.longitude, POINT_LENGTH) : point;
}
