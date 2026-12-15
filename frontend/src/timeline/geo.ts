const EARTH_RADIUS_KM = 6371;

export type Point = { lat: number; lng: number };

export const distanceKm = (from: Point, to: Point): number => {
    const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
    const latDelta = toRadians(to.lat - from.lat);
    const lngDelta = toRadians(to.lng - from.lng);
    const a =
        Math.sin(latDelta / 2) ** 2 +
        Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(lngDelta / 2) ** 2;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
};
