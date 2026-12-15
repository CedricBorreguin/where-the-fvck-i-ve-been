import { useCallback } from "react";
import useFormat from "./useFormat";
import useI18n from "./useI18n";

const usePlaceCount = () => {
    const { translate } = useI18n();
    const { number } = useFormat();

    return useCallback(
        (cities: { countryCode: string }[]) => {
            const countryCount = new Set(cities.map((city) => city.countryCode)).size;
            return {
                cityCount: translate(cities.length === 1 ? "cities_one" : "cities_other", {
                    count: number(cities.length),
                }),
                countryCount: translate(countryCount === 1 ? "countries_one" : "countries_other", {
                    count: number(countryCount),
                }),
            };
        },
        [translate, number]
    );
};

export default usePlaceCount;
