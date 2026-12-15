import { createContext, useContext } from "react";
import type { Activity, Flight, Visit } from "../../timeline/parseTimeline";
import type { TranslationKey } from "../../i18n/dictionaries/en";

type TimelineContextValue = {
    fileName: string | null;
    visits: Visit[];
    activities: Activity[];
    flights: Flight[];
    error: TranslationKey | null;
    loadFile: (file: File) => void;
};

export const TimelineContext = createContext<TimelineContextValue | null>(null);

export const useTimelineContext = (): TimelineContextValue => {
    const ctx = useContext(TimelineContext);
    if (!ctx) {
        throw new Error("useTimelineContext must be used within a TimelineProvider");
    }
    return ctx;
};
