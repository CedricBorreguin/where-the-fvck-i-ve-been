import { Coordinates } from "../types/city";

const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

export function distanceKm(from: Coordinates, to: Coordinates): number {
    const latDelta = toRadians(to.latitude - from.latitude);
    const lngDelta = toRadians(to.longitude - from.longitude);
    const a =
        Math.sin(latDelta / 2) ** 2 +
        Math.cos(toRadians(from.latitude)) *
            Math.cos(toRadians(to.latitude)) *
            Math.sin(lngDelta / 2) ** 2;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}
