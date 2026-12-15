import { setGlobalOptions } from "firebase-functions";
import { onRequest } from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import { getFirestore } from "firebase-admin/firestore";
import { initializeApp } from "firebase-admin/app";

import { MAX_POINTS_PER_REQUEST, POINT_LENGTH, SUPPORTED_LANGUAGES } from "./config/constants";
import { City } from "./types/city";
import { getArea } from "./utils/geohash";
import { findCity, reverseGeocodeAreas } from "./services/geocode";
import { fetchKnownAreas, saveAreas } from "./services/firestore";
import { toServedCityPoint } from "./services/airports";

const ALLOWED_DOMAINS = ["https://where-the-fvck-i-ve-been.web.app", "https://adondefuiaparar.com"];
const POINT_FORMAT = new RegExp(`^[0-9b-hjkmnp-z]{${POINT_LENGTH}}$`);

initializeApp();
// Each place not looked up before is a paid request to Google, so the work one caller can start is kept small.
setGlobalOptions({ maxInstances: 5, concurrency: 10, timeoutSeconds: 120 });

const isPointList = (value: unknown): value is string[] =>
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= MAX_POINTS_PER_REQUEST &&
    value.every((point) => typeof point === "string" && POINT_FORMAT.test(point));

export const fetchGeohashDetails = onRequest(
    { secrets: ["GOOGLE_MAPS_API_KEY"], cors: ALLOWED_DOMAINS },
    async (request, response) => {
        if (request.method !== "POST") {
            response.status(405).json({ message: "Use POST" });
            return;
        }

        const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY;

        if (!GOOGLE_MAPS_API_KEY) {
            logger.error("Google Maps API key is not set");
            response.status(500).json({ message: "Server configuration error" });
            return;
        }

        const { geohashes, language } = request.body ?? {};
        if (!isPointList(geohashes) || !SUPPORTED_LANGUAGES.includes(language)) {
            response.status(400).json({
                message: `Send 1 to ${MAX_POINTS_PER_REQUEST} geohashes and a supported language`,
            });
            return;
        }

        const pointByArea = new Map(geohashes.map((point) => [getArea(point), point]));
        const areas = [...pointByArea.keys()];
        const lookupPointByArea = new Map(
            [...pointByArea].map(([area, point]) => [area, toServedCityPoint(point)])
        );
        const lookupPoints = new Map(
            [...lookupPointByArea.values()].map((point) => [getArea(point), point])
        );
        const db = getFirestore();

        const known = await fetchKnownAreas(db, [...lookupPoints.keys()], language);
        const missingPoints = [...lookupPoints]
            .filter(([area]) => !known.has(area))
            .map(([, point]) => point);
        const found = await reverseGeocodeAreas(missingPoints, language, GOOGLE_MAPS_API_KEY);
        await saveAreas(db, found, language);
        logger.info(`${areas.length} areas, ${found.size} of ${missingPoints.length} looked up`);

        if (known.size + found.size === 0) {
            response.status(502).json({ message: "Geocoding is unavailable" });
            return;
        }

        const data: Record<string, City | null> = {};
        for (const area of areas) {
            const lookupArea = getArea(lookupPointByArea.get(area)!);
            const results = known.get(lookupArea) ?? found.get(lookupArea);
            data[area] = results ? findCity(results) : null;
        }

        response.status(200).json({ message: "Success", data });
    }
);
