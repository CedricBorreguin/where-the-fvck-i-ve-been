import React, { useCallback, useState } from "react";
import { TimelineContext } from "./Context";
import { parseTimeline, type Timeline } from "../../timeline/parseTimeline";
import type { TranslationKey } from "../../i18n/dictionaries/en";

const isJsonFile = (file: File) => file.type === "application/json" || file.name.endsWith(".json");

const readTimeline = async (file: File): Promise<Timeline | null> => {
    try {
        return parseTimeline(JSON.parse(await file.text()));
    } catch {
        return null;
    }
};

const EMPTY_TIMELINE: Timeline = { visits: [], activities: [], flights: [] };

const TimelineProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [fileName, setFileName] = useState<string | null>(null);
    const [timeline, setTimeline] = useState<Timeline>(EMPTY_TIMELINE);
    const [error, setError] = useState<TranslationKey | null>(null);

    const loadFile = useCallback(async (file: File) => {
        if (!isJsonFile(file)) {
            setError("file_type_error");
            return;
        }

        const fileTimeline = await readTimeline(file);
        setFileName(file.name);
        setTimeline(fileTimeline ?? EMPTY_TIMELINE);
        if (!fileTimeline) {
            setError("json_file_error");
        } else if (fileTimeline.visits.length === 0) {
            setError("no_places_found");
        } else {
            setError(null);
        }
    }, []);

    return (
        <TimelineContext.Provider value={{ fileName, ...timeline, error, loadFile }}>
            {children}
        </TimelineContext.Provider>
    );
};

export default TimelineProvider;
