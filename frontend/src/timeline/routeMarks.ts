import { distanceKm, type Point } from "./geo";
import { numberStays, type RouteStop, type Trip } from "./trips";
import type { CityInfo } from "./summary";

// A place passed through this close to a stay shares its point on the map.
const SAME_POINT_KM = 30;
// Home stays out of the frame when it would shrink a trip of three or more stays this much.
const HOME_SHRINK_LIMIT = 2.6;

export type RoutePoint = Point & {
    id: string;
    kind: "home" | "stay" | "pass";
    number: number | null;
    city: CityInfo | null;
};

export type RouteMarks = {
    points: RoutePoint[];
    legs: { fromId: string; toId: string; flown: boolean }[];
    sides: (Point & { city: CityInfo })[];
    framed: Point[];
};

export const homePointId = (trip: Trip) => `${trip.startMs}-home`;

// Longitudes follow the route, so a trip across the date line stays in one piece.
const unwrap = (lng: number, near: number) => lng + Math.round((near - lng) / 360) * 360;

const findSharedStay = (stops: RouteStop[], stop: RouteStop) =>
    stops.find(
        (other) =>
            other.isStay &&
            (other === stop ||
                other.city.id === stop.city.id ||
                (!stop.isStay && distanceKm(other, stop) < SAME_POINT_KM))
    );

export const stopPointIds = (trip: Trip): string[] => {
    const numbers = numberStays(trip);
    return trip.stops.map((stop) => {
        const stay = findSharedStay(trip.stops, stop);
        return stay
            ? `${trip.startMs}-stay-${numbers.get(stay.city.id)}`
            : `${trip.startMs}-pass-${stop.city.id}`;
    });
};

const mercator = ({ lat, lng }: Point) => ({
    x: lng / 360,
    y: Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI),
});

const span = (points: Point[]) => {
    const projected = points.map(mercator);
    const xs = projected.map((point) => point.x);
    const ys = projected.map((point) => point.y);
    return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
};

export const buildRouteMarks = (trip: Trip, home: Point): RouteMarks => {
    const numbers = numberStays(trip);
    const ids = stopPointIds(trip);

    let lng = home.lng;
    const lngs = trip.stops.map((stop) => (lng = unwrap(stop.lng, lng)));
    const startHome: RoutePoint = {
        ...home,
        id: homePointId(trip),
        kind: "home",
        number: null,
        city: null,
    };
    const endLng = unwrap(home.lng, lng);
    const endHome =
        endLng === home.lng ? startHome : { ...startHome, lng: endLng, id: `${startHome.id}-end` };

    const pointById = new Map<string, RoutePoint>();
    trip.stops.forEach((stop, index) => {
        if (pointById.has(ids[index])) return;
        const stay = findSharedStay(trip.stops, stop);
        const at = stay ?? stop;
        pointById.set(ids[index], {
            lat: at.lat,
            lng: lngs[trip.stops.indexOf(at)],
            id: ids[index],
            kind: stay ? "stay" : "pass",
            number: stay ? numbers.get(stay.city.id)! : null,
            city: at.city,
        });
    });

    const sides = trip.alsoVisited.map((place) => {
        const reached = lngs.filter((_, index) => trip.stops[index].startMs <= place.startMs);
        return {
            lat: place.lat,
            lng: unwrap(place.lng, reached[reached.length - 1] ?? home.lng),
            city: place.city,
        };
    });

    const homes = endHome === startHome ? [startHome] : [startHome, endHome];
    const core = [...pointById.values(), ...sides];
    const withHome = [...core, ...homes];
    const framesHome =
        span(core) < 1e-4 || numbers.size < 3 || span(withHome) < HOME_SHRINK_LIMIT * span(core);

    const way = [startHome.id, ...ids, endHome.id];
    return {
        points: [...homes, ...pointById.values()],
        legs: trip.legs.map((leg, index) => ({
            fromId: way[index],
            toId: way[index + 1],
            flown: leg.flown,
        })),
        sides,
        framed: framesHome ? withHome : core,
    };
};
