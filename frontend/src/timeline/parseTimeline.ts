import { z } from "zod";

// The site's content policy blocks eval, which zod would otherwise try for speed.
z.config({ jitless: true });
import geohash from "ngeohash";
import { distanceKm } from "./geo";

const AREA_LENGTH = 5;
const POINT_LENGTH = 6;
const MIN_VISIT_DURATION_MS = 30 * 60 * 1000;
const MIN_FLIGHT_KM = 100;

export type Place = {
    area: string;
    point: string;
    lat: number;
    lng: number;
};

export type Visit = Place & {
    startMs: number;
    endMs: number;
    year: number;
    month: number;
};

export const TRANSPORT_MODES = ["walking", "cycling", "driving", "transit", "flying", "other"] as const;
export type TransportMode = (typeof TRANSPORT_MODES)[number];

export type Activity = {
    distanceMeters: number;
    mode: TransportMode;
    year: number;
    month: number;
};

export type Flight = {
    startMs: number;
    endMs: number;
    from: Place;
    to: Place;
};

export type Timeline = {
    visits: Visit[];
    activities: Activity[];
    flights: Flight[];
};

type VisitSegment = {
    startTime: string;
    endTime: string;
    coordinates: string;
};

const AndroidVisitSegmentSchema = z
    .object({
        startTime: z.string(),
        endTime: z.string(),
        visit: z.object({
            topCandidate: z.object({ placeLocation: z.object({ latLng: z.string() }) }),
        }),
    })
    .transform(
        ({ startTime, endTime, visit }): VisitSegment => ({
            startTime,
            endTime,
            coordinates: visit.topCandidate.placeLocation.latLng,
        })
    );

const IosVisitSegmentSchema = z
    .object({
        startTime: z.string(),
        endTime: z.string(),
        visit: z.object({
            topCandidate: z.object({ placeLocation: z.string() }),
        }),
    })
    .transform(
        ({ startTime, endTime, visit }): VisitSegment => ({
            startTime,
            endTime,
            coordinates: visit.topCandidate.placeLocation,
        })
    );

const VisitSegmentSchema = z.union([AndroidVisitSegmentSchema, IosVisitSegmentSchema]);

// Android writes each end of a move as { latLng }, iPhone as text.
const MoveEndSchema = z.union([
    z.object({ latLng: z.string() }).transform((end) => end.latLng),
    z.string(),
]);

const MoveSegmentSchema = z.object({
    startTime: z.string(),
    endTime: z.string(),
    activity: z.object({
        start: MoveEndSchema,
        end: MoveEndSchema,
        distanceMeters: z.coerce.number(),
        topCandidate: z.object({ type: z.string() }),
    }),
});

// iPhone writes the distance as text.
const ActivitySegmentSchema = z.object({
    startTime: z.string(),
    activity: z.object({
        distanceMeters: z.coerce.number(),
        topCandidate: z.object({ type: z.string() }),
    }),
});

const MODE_KEYWORDS: [TransportMode, string[]][] = [
    ["walking", ["WALK", "RUN", "FOOT"]],
    ["cycling", ["CYCL", "BICYCLE"]],
    ["flying", ["FLY", "PLANE"]],
    ["transit", ["BUS", "TRAIN", "SUBWAY", "TRAM", "RAIL", "FERRY"]],
    ["driving", ["VEHICLE", "MOTORCYCL", "TAXI", "DRIV"]],
];

const toTransportMode = (activityType: string): TransportMode => {
    const type = activityType.toUpperCase();
    const match = MODE_KEYWORDS.find(([, keywords]) => keywords.some((word) => type.includes(word)));
    return match?.[0] ?? "other";
};

// Android exports an object with the segments inside; iPhone exports the bare list of segments.
const TimelineFileSchema = z.union([
    z.object({ semanticSegments: z.array(z.unknown()) }).transform((file) => file.semanticSegments),
    z.array(z.unknown()),
]);

// Android writes "19.43°, -99.13°" and iPhone "geo:19.43,-99.13".
const parseCoordinates = (text: string): { lat: number; lng: number } | null => {
    const [lat, lng] = text.replace("geo:", "").replaceAll("°", "").split(",").map(Number);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
};

const toPlace = (coordinates: string): Place | null => {
    const position = parseCoordinates(coordinates);
    if (!position) return null;

    const point = geohash.encode(position.lat, position.lng, POINT_LENGTH);
    return { area: point.slice(0, AREA_LENGTH), point, ...position };
};

const toVisit = (segment: unknown): Visit | null => {
    const parsed = VisitSegmentSchema.safeParse(segment);
    if (!parsed.success) return null;

    const { startTime, endTime, coordinates } = parsed.data;
    const start = new Date(startTime);
    const endMs = new Date(endTime).getTime();
    const durationMs = endMs - start.getTime();
    const place = toPlace(coordinates);
    if (!place || Number.isNaN(durationMs) || durationMs < MIN_VISIT_DURATION_MS) return null;

    return {
        ...place,
        startMs: start.getTime(),
        endMs,
        year: start.getFullYear(),
        month: start.getMonth(),
    };
};

const toActivity = (segment: unknown): Activity | null => {
    const parsed = ActivitySegmentSchema.safeParse(segment);
    if (!parsed.success) return null;

    const start = new Date(parsed.data.startTime);
    const { distanceMeters, topCandidate } = parsed.data.activity;
    if (Number.isNaN(start.getTime()) || !Number.isFinite(distanceMeters)) return null;

    return {
        distanceMeters,
        mode: toTransportMode(topCandidate.type),
        year: start.getFullYear(),
        month: start.getMonth(),
    };
};

const toFlight = (segment: unknown): Flight | null => {
    const parsed = MoveSegmentSchema.safeParse(segment);
    if (!parsed.success || toTransportMode(parsed.data.activity.topCandidate.type) !== "flying") {
        return null;
    }

    const { startTime, endTime, activity } = parsed.data;
    const startMs = new Date(startTime).getTime();
    const endMs = new Date(endTime).getTime();
    const from = toPlace(activity.start);
    const to = toPlace(activity.end);
    if (!from || !to || Number.isNaN(startMs) || Number.isNaN(endMs)) return null;

    // Google sometimes logs a flight that never happened, far shorter than the distance it claims to cover.
    const straightKm = distanceKm(from, to);
    const loggedKm = activity.distanceMeters / 1000;
    if (straightKm < MIN_FLIGHT_KM || loggedKm < straightKm / 2) return null;

    return { startMs, endMs, from, to };
};

export const parseTimeline = (json: unknown): Timeline | null => {
    const file = TimelineFileSchema.safeParse(json);
    if (!file.success) return null;

    return {
        visits: file.data.map(toVisit).filter((visit) => visit !== null),
        activities: file.data.map(toActivity).filter((activity) => activity !== null),
        flights: file.data.map(toFlight).filter((flight) => flight !== null),
    };
};
