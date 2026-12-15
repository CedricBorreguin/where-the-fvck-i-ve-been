import { useState } from "react";
import useFormat from "../../i18n/useFormat";
import useI18n from "../../i18n/useI18n";
import usePlaceCount from "../../i18n/usePlaceCount";
import { useCitiesContext } from "../../providers/Cities/Context";
import useCityLabel from "../../providers/Cities/useCityLabel";
import useHighlights from "../../providers/Cities/useHighlights";
import type { Story } from "../../share/story";
import { cityCenter } from "../../timeline/summary";

const TOP_CITIES = 3;

const flagUrl = (countryCode: string) => `/svg-circle-flags/${countryCode.toLowerCase()}.svg`;

const useStory = (): Story => {
    const { translate } = useI18n();
    const { days, period } = useFormat();
    const placeCount = usePlaceCount();
    const { cityLabel } = useCityLabel();
    const { visibleCities, mode, year, month } = useCitiesContext();
    const { counts, distance, home, farthest, topCities } = useHighlights();

    const buildStory = (): Story => {
        const { cityCount, countryCount } = placeCount(visibleCities);
        const byMostDays = [...visibleCities].sort((a, b) => b.days - a.days);
        return {
            title: translate("app_title"),
            period: period(year!, mode === "month" ? month : null),
            site: window.location.host,
            placeCount: `${cityCount} · ${countryCount}`,
            counts,
            distance,
            home,
            farthest,
            topCitiesTitle: translate("top_cities"),
            topCities: topCities.slice(0, TOP_CITIES).map((city) => ({
                label: cityLabel(city.key),
                detail: days(city.days),
                flagUrl: flagUrl(city.countryCode),
            })),
            cities: visibleCities.map(cityCenter),
            flagUrls: [...new Set(byMostDays.map((city) => flagUrl(city.countryCode)))],
        };
    };

    // Nothing behind the open dialog can change, so the story is built once.
    const [story] = useState(buildStory);
    return story;
};

export default useStory;
