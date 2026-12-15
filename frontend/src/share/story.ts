import type { MapPoint } from "./projection";

export type Stat = { label: string; value: string; detail?: string };

export type TopCity = { label: string; detail: string; flagUrl: string };

export type Story = {
    title: string;
    period: string;
    site: string;
    placeCount: string;
    counts: Stat[];
    distance: Stat | null;
    home: Stat | null;
    farthest: Stat | null;
    topCitiesTitle: string;
    topCities: TopCity[];
    cities: MapPoint[];
    flagUrls: string[];
};
