import type { Flight, Place, Visit } from "./parseTimeline";
import type { CitiesByArea, CityInfo } from "./summary";
import { distanceKm, type Point } from "./geo";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const NIGHT_MS = 6 * HOUR_MS;
const MIN_NIGHT_MS = 3 * HOUR_MS;
// Visits this close in time to a flight or a stay belong to it.
const NEARBY_MS = 6 * HOUR_MS;
const FLIGHT_SEARCH_MS = 14 * HOUR_MS;
const SAME_PLACE_KM = 30;
const AIRPORT_KM = 45;
// Some flights are missing from the file; covering this much ground this fast still means flying.
const UNLOGGED_FLIGHT_KM = 400;
const UNLOGGED_FLIGHT_KMH = 140;

// Closer than this still counts as being home.
export const HOME_RADIUS_KM = 50;

export type TripCity = Point & { city: CityInfo; startMs: number };

export type RouteStop = TripCity & {
    endMs: number;
    // Places where a night was spent; the others were only passed through.
    nights: number;
    isStay: boolean;
    isLayover: boolean;
};

export type Trip = {
    startMs: number;
    endMs: number;
    days: number;
    cities: CityInfo[];
    // The way from home and back, home left out. Legs has one more entry: whether each leg was flown.
    stops: RouteStop[];
    legs: { flown: boolean }[];
    alsoVisited: TripCity[];
};

type Waypoint = Point & { startMs: number; endMs: number };
type Block = Waypoint & { city: CityInfo };
type Touch = Place & { startMs: number; endMs: number; arrives: boolean; departs: boolean };

const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
const nextDay = (ms: number) => {
    const day = new Date(ms);
    day.setDate(day.getDate() + 1);
    return day.getTime();
};

const overlapMs = (span: { startMs: number; endMs: number }, startMs: number, endMs: number) =>
    Math.max(0, Math.min(span.endMs, endMs) - Math.max(span.startMs, startMs));

const isNear = (span: { startMs: number; endMs: number }, startMs: number, endMs: number) =>
    span.startMs < endMs + NEARBY_MS && span.endMs > startMs - NEARBY_MS;

// Back-to-back visits in the same city become one block.
const toBlocks = (visits: Visit[], citiesByArea: CitiesByArea): Block[] => {
    const blocks: Block[] = [];
    for (const visit of visits) {
        const city = citiesByArea[visit.area];
        if (!city) continue;
        const last = blocks[blocks.length - 1];
        if (last?.city.id === city.id) {
            last.endMs = Math.max(last.endMs, visit.endMs);
        } else {
            blocks.push({ city, lat: visit.lat, lng: visit.lng, startMs: visit.startMs, endMs: visit.endMs });
        }
    }
    return blocks;
};

// Each night counts for the city where most of it, from midnight to 6 am, was spent.
const findNights = (blocks: Block[], startMs: number, endMs: number) => {
    const nights: { cityId: string; dayMs: number }[] = [];
    for (let dayMs = startOfDay(startMs); dayMs <= endMs; dayMs = nextDay(dayMs)) {
        const msByCity = new Map<string, number>();
        for (const block of blocks) {
            const ms = overlapMs(block, dayMs, dayMs + NIGHT_MS);
            if (ms > 0) msByCity.set(block.city.id, (msByCity.get(block.city.id) ?? 0) + ms);
        }
        const [cityId, ms] = [...msByCity].sort((a, b) => b[1] - a[1])[0] ?? [];
        if (cityId && ms >= MIN_NIGHT_MS) nights.push({ cityId, dayMs });
    }
    return nights;
};

const findStays = (blocks: Block[], startMs: number, endMs: number, position: (city: CityInfo) => Point) => {
    const runs: { cityId: string; firstNightMs: number; nights: number }[] = [];
    for (const night of findNights(blocks, startMs, endMs)) {
        const last = runs[runs.length - 1];
        if (last?.cityId === night.cityId) last.nights++;
        else runs.push({ cityId: night.cityId, firstNightMs: night.dayMs, nights: 1 });
    }

    // A trip without a night stays where most of the time went.
    if (runs.length === 0) {
        const msByCity = new Map<string, number>();
        for (const block of blocks) {
            msByCity.set(block.city.id, (msByCity.get(block.city.id) ?? 0) + block.endMs - block.startMs);
        }
        const [cityId] = [...msByCity].sort((a, b) => b[1] - a[1])[0];
        runs.push({ cityId, firstNightMs: NaN, nights: 0 });
    }

    const arrivals = runs.map((run) => {
        const ownBlocks = blocks.filter((block) => block.city.id === run.cityId);
        if (Number.isNaN(run.firstNightMs)) return ownBlocks[0].startMs;
        const nightBlock = ownBlocks.reduce((best, block) =>
            overlapMs(block, run.firstNightMs, run.firstNightMs + NIGHT_MS) >
            overlapMs(best, run.firstNightMs, run.firstNightMs + NIGHT_MS)
                ? block
                : best
        );
        return nightBlock.startMs;
    });

    return runs.map((run, index): RouteStop => {
        const arrivalMs = arrivals[index];
        const nextArrivalMs = arrivals[index + 1] ?? Infinity;
        const cityBlocks = blocks.filter((block) => block.city.id === run.cityId);
        const stayBlocks = cityBlocks.filter(
            (block) => block.startMs >= arrivalMs && block.startMs < nextArrivalMs
        );
        const ownBlocks = stayBlocks.length > 0 ? stayBlocks : cityBlocks;
        const city = ownBlocks[0].city;
        return {
            ...position(city),
            city,
            startMs: arrivalMs,
            endMs: Math.max(...ownBlocks.map((block) => block.endMs)),
            nights: run.nights,
            isStay: true,
            isLayover: false,
        };
    });
};

// Where flights left or landed; landing and leaving the same airport is one touch.
const findTouches = (flights: Flight[]): Touch[] => {
    const touches: Touch[] = [];
    const ends = flights
        .flatMap((flight) => [
            { ...flight.from, atMs: flight.startMs, departs: true },
            { ...flight.to, atMs: flight.endMs, departs: false },
        ])
        .sort((a, b) => a.atMs - b.atMs);
    for (const end of ends) {
        const last = touches[touches.length - 1];
        if (last && distanceKm(last, end) < SAME_PLACE_KM && end.atMs - last.endMs < DAY_MS) {
            last.endMs = end.atMs;
            last.arrives ||= !end.departs;
            last.departs ||= end.departs;
        } else {
            touches.push({ ...end, startMs: end.atMs, endMs: end.atMs, arrives: !end.departs, departs: end.departs });
        }
    }
    return touches;
};

const findPasses = (
    touches: Touch[],
    blocks: Block[],
    citiesByArea: CitiesByArea,
    position: (city: CityInfo) => Point | null
): RouteStop[] =>
    touches.flatMap((touch) => {
        const nearby = blocks.filter(
            (block) => distanceKm(block, touch) < SAME_PLACE_KM && isNear(block, touch.startMs, touch.endMs)
        );
        const city =
            [...nearby].sort((a, b) => distanceKm(a, touch) - distanceKm(b, touch))[0]?.city ??
            citiesByArea[touch.area];
        if (!city) return [];

        return [
            {
                ...(position(city) ?? touch),
                city,
                startMs: touch.arrives ? touch.startMs : Math.min(touch.startMs, ...nearby.map((b) => b.startMs)),
                endMs: touch.departs ? touch.endMs : Math.max(touch.endMs, ...nearby.map((b) => b.endMs)),
                nights: 0,
                isStay: false,
                isLayover: false,
            },
        ];
    });

const wasFlown = (from: Waypoint, to: Waypoint, flights: Flight[], touchesHome: boolean) => {
    const km = distanceKm(from, to);
    if (km <= AIRPORT_KM) return false;

    const logged = flights.some(
        (flight) =>
            flight.startMs >= from.endMs - FLIGHT_SEARCH_MS &&
            flight.endMs <= to.startMs + FLIGHT_SEARCH_MS &&
            distanceKm(flight.from, from) < AIRPORT_KM &&
            distanceKm(flight.to, to) < AIRPORT_KM
    );
    const hours = Math.max(0.5, (to.startMs - from.endMs) / HOUR_MS);
    return logged || (!touchesHome && km > UNLOGGED_FLIGHT_KM && km / hours > UNLOGGED_FLIGHT_KMH);
};

export const buildRoute = (
    tripVisits: Visit[],
    flights: Flight[],
    citiesByArea: CitiesByArea,
    home: { city: CityInfo | null; position: Point },
    centers: Map<string, Point>
): Pick<Trip, "cities" | "stops" | "legs" | "alsoVisited"> => {
    const blocks = toBlocks(tripVisits, citiesByArea);
    const startMs = tripVisits[0].startMs;
    const endMs = Math.max(...tripVisits.map((visit) => visit.endMs));
    const tripFlights = flights.filter(
        (flight) => flight.endMs > startMs - FLIGHT_SEARCH_MS && flight.startMs < endMs + FLIGHT_SEARCH_MS
    );
    const centerOf = (city: CityInfo) => centers.get(city.id) ?? null;
    const cities = [...new Map(blocks.map((block) => [block.city.id, block.city])).values()];
    if (blocks.length === 0) return { cities, stops: [], legs: [], alsoVisited: [] };

    const stays = findStays(blocks, startMs, endMs, (city) => {
        const firstBlock = blocks.find((block) => block.city.id === city.id)!;
        return centerOf(city) ?? firstBlock;
    });
    const isWithinStay = (pass: RouteStop) =>
        stays.some(
            (stay) =>
                (stay.city.id === pass.city.id || distanceKm(stay, pass) < SAME_PLACE_KM) &&
                isNear(stay, pass.startMs, pass.endMs)
        );
    const passes = findPasses(findTouches(tripFlights), blocks, citiesByArea, centerOf).filter(
        (pass) =>
            pass.city.id !== home.city?.id &&
            distanceKm(pass, home.position) >= HOME_RADIUS_KM &&
            !isWithinStay(pass)
    );

    const stops = [...stays, ...passes]
        .sort((a, b) => a.startMs - b.startMs)
        .filter((stop, index, all) => stop.isStay || all[index - 1]?.city.id !== stop.city.id);

    const homeAt = (atMs: number): Waypoint => ({ ...home.position, startMs: atMs, endMs: atMs });
    const way: Waypoint[] = [homeAt(startMs), ...stops, homeAt(endMs)];
    const legs = way.slice(1).map((to, index) => ({
        flown: wasFlown(way[index], to, tripFlights, index === 0 || index === way.length - 2),
    }));
    for (const [index, stop] of stops.entries()) {
        stop.isLayover = !stop.isStay && legs[index].flown && legs[index + 1].flown;
    }

    const onRoute = new Set(stops.map((stop) => stop.city.id));
    const alsoVisited = cities
        .filter((city) => !onRoute.has(city.id))
        .map((city): TripCity => {
            const firstBlock = blocks.find((block) => block.city.id === city.id)!;
            return { ...(centerOf(city) ?? firstBlock), city, startMs: firstBlock.startMs };
        });
    return { cities, stops, legs, alsoVisited };
};

// Stays are numbered in the order they were reached; coming back to a city keeps its number.
export const numberStays = (trip: Trip) => {
    const numbers = new Map<string, number>();
    for (const stop of trip.stops) {
        if (stop.isStay && !numbers.has(stop.city.id)) numbers.set(stop.city.id, numbers.size + 1);
    }
    return numbers;
};

const nightsByKey = <Key,>(trip: Trip, keyOf: (city: CityInfo) => Key) => {
    const nights = new Map<Key, number>();
    for (const stop of trip.stops.filter((stop) => stop.isStay)) {
        const key = keyOf(stop.city);
        nights.set(key, (nights.get(key) ?? 0) + stop.nights);
    }
    return nights;
};

// The cities with the most nights name the trip, in the order they were reached.
export const mainCities = (trip: Trip, max: number): CityInfo[] => {
    const byId = new Map(trip.stops.map((stop) => [stop.city.id, stop.city]));
    const nights = [...nightsByKey(trip, (city) => city.id)];
    const kept = new Set(
        [...nights]
            .sort((a, b) => b[1] - a[1])
            .slice(0, max)
            .map(([cityId]) => cityId)
    );
    return nights.filter(([cityId]) => kept.has(cityId)).map(([cityId]) => byId.get(cityId)!);
};

export const countriesByNights = (trip: Trip): string[] => {
    const nights = [...nightsByKey(trip, (city) => city.countryCode)].sort((a, b) => b[1] - a[1]);
    return [
        ...new Set([
            ...nights.map(([countryCode]) => countryCode),
            ...trip.cities.map((city) => city.countryCode),
        ]),
    ];
};
