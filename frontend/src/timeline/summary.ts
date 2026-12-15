import geohash from "ngeohash";
import {
    TRANSPORT_MODES,
    type Activity,
    type Flight,
    type TransportMode,
    type Visit,
} from "./parseTimeline";
import { distanceKm, type Point } from "./geo";
import { buildRoute, HOME_RADIUS_KM, type Trip } from "./trips";

const OUTSKIRTS_MAX_KM = 30;

export type CityInfo = {
    id: string;
    town: string | null;
    countryCode: string;
    municipalityId: string | null;
};

export type CitiesByArea = Record<string, CityInfo | null>;

export type City = {
    key: string;
    town: string | null;
    countryCode: string;
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
    days: number;
    firstMs: number;
    lastMs: number;
};

export type Summary = {
    home: CityInfo | null;
    homeCenter: Point | null;
    trips: Trip[];
    daysAway: number;
    farthest: { cityKey: string; km: number } | null;
    kmByMode: Record<TransportMode, number>;
    totalKm: number;
};

type IsInPeriod = (date: Date) => boolean;

export const cityCenter = (city: City): Point => ({
    lat: (city.minLat + city.maxLat) / 2,
    lng: (city.minLng + city.maxLng) / 2,
});

const daysBetween = (startMs: number, endMs: number, isInPeriod: IsInPeriod): string[] => {
    const days: string[] = [];
    const day = new Date(startMs);
    day.setHours(0, 0, 0, 0);
    while (day.getTime() <= endMs) {
        if (isInPeriod(day)) days.push(day.toDateString());
        day.setDate(day.getDate() + 1);
    }
    return days;
};

const areaCenter = (area: string): Point => {
    const { latitude, longitude } = geohash.decode(area);
    return { lat: latitude, lng: longitude };
};

// A highway stop or a park is in a municipality but in no city: it counts as the nearest city of that municipality.
export const joinOutskirts = (citiesByArea: CitiesByArea): CitiesByArea => {
    const areas = Object.entries(citiesByArea);

    const findNearestCity = (area: string, municipalityId: string): CityInfo | null => {
        let nearest: CityInfo | null = null;
        let nearestKm = OUTSKIRTS_MAX_KM;
        for (const [otherArea, city] of areas) {
            if (city?.municipalityId !== municipalityId || city.id === municipalityId) continue;
            const km = distanceKm(areaCenter(area), areaCenter(otherArea));
            if (km <= nearestKm) {
                nearest = city;
                nearestKm = km;
            }
        }
        return nearest;
    };

    return Object.fromEntries(
        areas.map(([area, city]) => {
            const isOutsideCity = city !== null && city.id === city.municipalityId;
            return [area, isOutsideCity ? findNearestCity(area, city.id) ?? city : city];
        })
    );
};

export const findHomeVisit = (visits: Visit[]): Visit | null => {
    const timeByArea = new Map<string, number>();
    let home: Visit | null = null;
    let homeTime = 0;
    for (const visit of visits) {
        const time = (timeByArea.get(visit.area) ?? 0) + visit.endMs - visit.startMs;
        timeByArea.set(visit.area, time);
        if (time > homeTime) {
            home = visit;
            homeTime = time;
        }
    }
    return home;
};

export const buildCities = (
    visits: Visit[],
    citiesByArea: CitiesByArea,
    isInPeriod: IsInPeriod
): City[] => {
    const cities = new Map<string, City>();
    const daysByCity = new Map<string, Set<string>>();

    for (const visit of visits) {
        const info = citiesByArea[visit.area];
        if (!info) continue;

        const city = cities.get(info.id);
        cities.set(info.id, {
            key: info.id,
            town: info.town,
            countryCode: info.countryCode,
            minLat: Math.min(city?.minLat ?? visit.lat, visit.lat),
            maxLat: Math.max(city?.maxLat ?? visit.lat, visit.lat),
            minLng: Math.min(city?.minLng ?? visit.lng, visit.lng),
            maxLng: Math.max(city?.maxLng ?? visit.lng, visit.lng),
            days: 0,
            firstMs: Math.min(city?.firstMs ?? visit.startMs, visit.startMs),
            lastMs: Math.max(city?.lastMs ?? visit.endMs, visit.endMs),
        });

        const days = daysByCity.get(info.id) ?? new Set<string>();
        daysBetween(visit.startMs, visit.endMs, isInPeriod).forEach((day) => days.add(day));
        daysByCity.set(info.id, days);
    }

    return [...cities.values()].map((city) => ({
        ...city,
        days: daysByCity.get(city.key)?.size ?? 0,
    }));
};

// The middle of the area where each city was visited, as its markers sit on the map.
const findCityCenters = (visits: Visit[], citiesByArea: CitiesByArea): Map<string, Point> => {
    const bounds = new Map<string, { minLat: number; maxLat: number; minLng: number; maxLng: number }>();
    for (const visit of visits) {
        const cityId = citiesByArea[visit.area]?.id;
        if (!cityId) continue;
        const box = bounds.get(cityId);
        bounds.set(cityId, {
            minLat: Math.min(box?.minLat ?? visit.lat, visit.lat),
            maxLat: Math.max(box?.maxLat ?? visit.lat, visit.lat),
            minLng: Math.min(box?.minLng ?? visit.lng, visit.lng),
            maxLng: Math.max(box?.maxLng ?? visit.lng, visit.lng),
        });
    }
    return new Map(
        [...bounds].map(([cityId, box]) => [
            cityId,
            { lat: (box.minLat + box.maxLat) / 2, lng: (box.minLng + box.maxLng) / 2 },
        ])
    );
};

const buildTrips = (
    visits: Visit[],
    flights: Flight[],
    citiesByArea: CitiesByArea,
    home: { city: CityInfo | null; position: Point; visit: Visit },
    centers: Map<string, Point>,
    isInPeriod: IsInPeriod
): { trips: Trip[]; farthest: Summary["farthest"] } => {
    const visitsByTrip: Visit[][] = [];
    let farthest: Summary["farthest"] = null;
    let isAway = false;

    for (const visit of [...visits].sort((a, b) => a.startMs - b.startMs)) {
        const km = distanceKm(home.visit, visit);
        if (km < HOME_RADIUS_KM) {
            isAway = false;
            continue;
        }

        const cityKey = citiesByArea[visit.area]?.id;
        if (!cityKey) continue;

        if (!isAway) {
            visitsByTrip.push([]);
            isAway = true;
        }
        visitsByTrip[visitsByTrip.length - 1].push(visit);
        if (!farthest || km > farthest.km) farthest = { cityKey, km };
    }

    const trips = visitsByTrip.map((tripVisits): Trip => {
        const startMs = tripVisits[0].startMs;
        const endMs = Math.max(...tripVisits.map((visit) => visit.endMs));
        return {
            startMs,
            endMs,
            days: daysBetween(startMs, endMs, isInPeriod).length,
            ...buildRoute(tripVisits, flights, citiesByArea, home, centers),
        };
    });
    return { trips, farthest };
};

export const buildSummary = (
    visits: Visit[],
    activities: Activity[],
    flights: Flight[],
    citiesByArea: CitiesByArea,
    homeVisit: Visit | null,
    isInPeriod: IsInPeriod
): Summary => {
    const home = homeVisit ? citiesByArea[homeVisit.area] ?? null : null;
    const centers = findCityCenters(homeVisit ? [...visits, homeVisit] : visits, citiesByArea);
    const homeCenter = homeVisit ? (home && centers.get(home.id)) ?? homeVisit : null;
    const { trips, farthest } =
        homeVisit && homeCenter
            ? buildTrips(
                  visits,
                  flights,
                  citiesByArea,
                  { city: home, position: homeCenter, visit: homeVisit },
                  centers,
                  isInPeriod
              )
            : { trips: [], farthest: null };

    const kmByMode = Object.fromEntries(TRANSPORT_MODES.map((mode) => [mode, 0])) as Record<
        TransportMode,
        number
    >;
    for (const activity of activities) {
        kmByMode[activity.mode] += activity.distanceMeters / 1000;
    }

    return {
        home,
        homeCenter: homeCenter ? { lat: homeCenter.lat, lng: homeCenter.lng } : null,
        trips,
        daysAway: trips.reduce((total, trip) => total + trip.days, 0),
        farthest,
        kmByMode,
        totalKm: Object.values(kmByMode).reduce((total, km) => total + km, 0),
    };
};
