import useFormat from "../../i18n/useFormat";
import useI18n from "../../i18n/useI18n";
import type { Stat } from "../../share/story";
import { useCitiesContext } from "./Context";
import useCityLabel from "./useCityLabel";

const TOP_CITIES = 5;

const useHighlights = () => {
    const { translate } = useI18n();
    const { number, kilometers } = useFormat();
    const { visibleCities, hiddenCityKeys, summary } = useCitiesContext();
    const { cityLabel, placeLabel } = useCityLabel();

    const countryCount = new Set(visibleCities.map((city) => city.countryCode)).size;
    const counts: Stat[] = [
        { label: translate("cities_title"), value: number(visibleCities.length) },
        { label: translate("countries_title"), value: number(countryCount) },
    ];
    if (summary.home) {
        counts.push(
            { label: translate("trips_title"), value: number(summary.trips.length) },
            { label: translate("days_away"), value: number(summary.daysAway) }
        );
    }

    const distance: Stat | null =
        summary.totalKm >= 1
            ? { label: translate("distance"), value: kilometers(summary.totalKm) }
            : null;
    const home: Stat | null =
        summary.home && !hiddenCityKeys.has(summary.home.id)
            ? { label: translate("home"), value: placeLabel(summary.home) }
            : null;
    const farthest: Stat | null =
        summary.farthest && !hiddenCityKeys.has(summary.farthest.cityKey)
            ? {
                  label: translate("farthest"),
                  value: cityLabel(summary.farthest.cityKey),
                  detail: kilometers(summary.farthest.km),
              }
            : null;

    const topCities = visibleCities
        .filter((city) => city.key !== summary.home?.id)
        .sort((a, b) => b.days - a.days)
        .slice(0, TOP_CITIES);

    return { counts, distance, home, farthest, topCities };
};

export default useHighlights;
