import React, { useCallback, useMemo, useState } from "react";
import { CitiesContext, type PeriodMode } from "./Context";
import { useTimelineContext } from "../Timeline/Context";
import { API_URL } from "../../config";
import type { TranslationKey } from "../../i18n/dictionaries/en";
import type { SupportedLang } from "../../i18n/langs";
import useI18n from "../../i18n/useI18n";
import {
    buildCities,
    buildSummary,
    findHomeVisit,
    joinOutskirts,
    type CitiesByArea,
} from "../../timeline/summary";
import type { Trip } from "../../timeline/trips";

// The server takes at most this many points per request: functions/src/config/constants.ts
const POINTS_PER_REQUEST = 100;
const PARALLEL_REQUESTS = 3;

const fetchCities = async (points: string[], language: SupportedLang): Promise<CitiesByArea> => {
    const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ geohashes: points, language }),
    });
    if (!response.ok) {
        throw new Error(`Cities request failed with status ${response.status}`);
    }
    const { data } = (await response.json()) as { data: CitiesByArea };
    return data;
};

const CitiesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { selectedLang } = useI18n();
    const { visits, activities, flights } = useTimelineContext();
    const [mode, setMode] = useState<PeriodMode>("year");
    const [pickedYear, setPickedYear] = useState<number | null>(null);
    const [pickedMonth, setPickedMonth] = useState<number | null>(null);
    const [foundCities, setFoundCities] = useState<CitiesByArea>({});
    const citiesByArea = useMemo(() => joinOutskirts(foundCities), [foundCities]);
    const [hiddenCityKeys, setHiddenCityKeys] = useState<Set<string>>(new Set());
    const [selectedTripStartMs, setSelectedTripStartMs] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<TranslationKey | null>(null);

    const years = useMemo(
        () => [...new Set(visits.map((visit) => visit.year))].sort((a, b) => b - a),
        [visits]
    );
    const year = pickedYear !== null && years.includes(pickedYear) ? pickedYear : years[0] ?? null;

    const monthsWithVisits = useMemo(
        () => new Set(visits.filter((visit) => visit.year === year).map((visit) => visit.month)),
        [visits, year]
    );
    const month =
        pickedMonth !== null && monthsWithVisits.has(pickedMonth)
            ? pickedMonth
            : monthsWithVisits.size > 0
            ? Math.max(...monthsWithVisits)
            : null;

    const periodVisits = useMemo(
        () =>
            visits.filter(
                (visit) => visit.year === year && (mode === "year" || visit.month === month)
            ),
        [visits, mode, year, month]
    );

    const periodActivities = useMemo(
        () =>
            activities.filter(
                (activity) =>
                    activity.year === year && (mode === "year" || activity.month === month)
            ),
        [activities, mode, year, month]
    );

    const isInPeriod = useCallback(
        (date: Date) =>
            date.getFullYear() === year && (mode === "year" || date.getMonth() === month),
        [mode, year, month]
    );

    const homeVisit = useMemo(() => findHomeVisit(visits), [visits]);

    // Where a flight left or landed names the stops of a trip when no visit was long enough to count.
    const flightEnds = useMemo(
        () =>
            flights
                .filter((flight) => isInPeriod(new Date(flight.startMs)))
                .flatMap((flight) => [flight.from, flight.to]),
        [flights, isInPeriod]
    );

    const pendingPoints = useMemo(() => {
        const pointByArea = new Map<string, string>();
        const places = [...periodVisits, ...flightEnds, ...(homeVisit ? [homeVisit] : [])];
        for (const place of places) {
            if (!(place.area in citiesByArea)) {
                pointByArea.set(place.area, place.point);
            }
        }
        return [...pointByArea.values()];
    }, [periodVisits, flightEnds, homeVisit, citiesByArea]);

    const canFindCities = pendingPoints.length > 0;

    const findCities = useCallback(async () => {
        setLoading(true);
        setError(null);
        const batches: string[][] = [];
        for (let start = 0; start < pendingPoints.length; start += POINTS_PER_REQUEST) {
            batches.push(pendingPoints.slice(start, start + POINTS_PER_REQUEST));
        }

        let failed = false;
        const sendBatches = async () => {
            for (let batch = batches.shift(); batch && !failed; batch = batches.shift()) {
                try {
                    const found = await fetchCities(batch, selectedLang);
                    setFoundCities((known) => ({ ...known, ...found }));
                } catch (cause) {
                    console.error(cause);
                    failed = true;
                }
            }
        };
        await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, sendBatches));
        if (failed) setError("cities_error");
        setLoading(false);
    }, [pendingPoints, selectedLang]);

    const cities = useMemo(
        () => (canFindCities ? [] : buildCities(periodVisits, citiesByArea, isInPeriod)),
        [periodVisits, citiesByArea, isInPeriod, canFindCities]
    );

    const visibleCities = useMemo(
        () => cities.filter((city) => !hiddenCityKeys.has(city.key)),
        [cities, hiddenCityKeys]
    );

    const summary = useMemo(
        () =>
            buildSummary(
                periodVisits,
                periodActivities,
                flights,
                citiesByArea,
                homeVisit,
                isInPeriod
            ),
        [periodVisits, periodActivities, flights, citiesByArea, homeVisit, isInPeriod]
    );

    const selectedTrip = canFindCities
        ? null
        : summary.trips.find((trip) => trip.startMs === selectedTripStartMs) ?? null;
    const selectTrip = useCallback(
        (trip: Trip | null) => setSelectedTripStartMs(trip?.startMs ?? null),
        []
    );

    const noCitiesFound = periodVisits.length > 0 && !canFindCities && cities.length === 0;

    const toggleCity = useCallback((cityKey: string) => {
        setHiddenCityKeys((hidden) => {
            const next = new Set(hidden);
            if (!next.delete(cityKey)) next.add(cityKey);
            return next;
        });
    }, []);

    const clearErrorAnd =
        <Value,>(set: (value: Value) => void) =>
        (value: Value) => {
            setError(null);
            set(value);
        };

    return (
        <CitiesContext.Provider
            value={{
                mode,
                setMode: clearErrorAnd(setMode),
                years,
                year,
                setYear: clearErrorAnd(setPickedYear),
                monthsWithVisits,
                month,
                setMonth: clearErrorAnd(setPickedMonth),
                cities,
                visibleCities,
                summary,
                hiddenCityKeys,
                toggleCity,
                selectedTrip,
                selectTrip,
                canFindCities,
                findCities,
                loading,
                error: error ?? (noCitiesFound ? "no_cities_found" : null),
            }}
        >
            {children}
        </CitiesContext.Provider>
    );
};

export default CitiesProvider;
