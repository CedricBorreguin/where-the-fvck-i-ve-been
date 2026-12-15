import { createContext, useContext } from "react";
import type { TranslationKey } from "../../i18n/dictionaries/en";
import type { City, Summary } from "../../timeline/summary";
import type { Trip } from "../../timeline/trips";

export type PeriodMode = "year" | "month";

type CitiesContextValue = {
    mode: PeriodMode;
    setMode: (mode: PeriodMode) => void;
    years: number[];
    year: number | null;
    setYear: (year: number) => void;
    monthsWithVisits: Set<number>;
    month: number | null;
    setMonth: (month: number) => void;
    cities: City[];
    visibleCities: City[];
    summary: Summary;
    hiddenCityKeys: Set<string>;
    toggleCity: (cityKey: string) => void;
    selectedTrip: Trip | null;
    selectTrip: (trip: Trip | null) => void;
    canFindCities: boolean;
    findCities: () => void;
    loading: boolean;
    error: TranslationKey | null;
};

export const CitiesContext = createContext<CitiesContextValue | null>(null);

export const useCitiesContext = (): CitiesContextValue => {
    const ctx = useContext(CitiesContext);
    if (!ctx) {
        throw new Error("useCitiesContext must be used within a CitiesProvider");
    }
    return ctx;
};
