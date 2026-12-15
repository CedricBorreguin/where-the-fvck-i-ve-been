import { useMemo } from "react";
import useI18n from "../../i18n/useI18n";
import useFormat from "../../i18n/useFormat";
import { useCitiesContext } from "../../providers/Cities/Context";
import useCityLabel from "../../providers/Cities/useCityLabel";
import { mainCities, type RouteStop, type Trip } from "../../timeline/trips";

const TITLE_CITIES = 3;

const useTripLabels = () => {
    const { translate } = useI18n();
    const { list } = useFormat();
    const { summary } = useCitiesContext();
    const { placeLabel } = useCityLabel();

    return useMemo(
        () => ({
            home: summary.home ? placeLabel(summary.home) : translate("home"),
            title: (trip: Trip) => list(mainCities(trip, TITLE_CITIES).map(placeLabel)),
            destination: (trip: Trip) => mainCities(trip, 1).map(placeLabel)[0] ?? "",
            stop: (stop: RouteStop) =>
                stop.isLayover
                    ? translate("layover_in", { city: placeLabel(stop.city) })
                    : placeLabel(stop.city),
        }),
        [summary.home, placeLabel, translate, list]
    );
};

export default useTripLabels;
