import React, { useCallback, useState } from "react";
import { TimelineContext } from "./Context";
import { readTimeline, type Timeline } from "../../timeline/parseTimeline";
import { FileReadError } from "../../timeline/readSegments";
import type { TranslationKey } from "../../i18n/dictionaries/en";

const isJsonFile = (file: File) => file.type === "application/json" || file.name.endsWith(".json");

const EMPTY_TIMELINE: Timeline = { visits: [], activities: [], flights: [] };

type FileResult = { timeline: Timeline; error: TranslationKey | null };

const readTimelineFile = async (file: File): Promise<FileResult> => {
    try {
        const timeline = await readTimeline(file);
        return { timeline, error: timeline.visits.length === 0 ? "no_places_found" : null };
    } catch (error) {
        console.error(error);
        const fileError = error instanceof FileReadError ? "file_read_error" : "json_file_error";
        return { timeline: EMPTY_TIMELINE, error: fileError };
    }
};

const TimelineProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [fileName, setFileName] = useState<string | null>(null);
    const [timeline, setTimeline] = useState<Timeline>(EMPTY_TIMELINE);
    const [error, setError] = useState<TranslationKey | null>(null);

    const loadFile = useCallback(async (file: File) => {
        if (!isJsonFile(file)) {
            setError("file_type_error");
            return;
        }

        const result = await readTimelineFile(file);
        setFileName(file.name);
        setTimeline(result.timeline);
        setError(result.error);
    }, []);

    return (
        <TimelineContext.Provider value={{ fileName, ...timeline, error, loadFile }}>
            {children}
        </TimelineContext.Provider>
    );
};

export default TimelineProvider;
