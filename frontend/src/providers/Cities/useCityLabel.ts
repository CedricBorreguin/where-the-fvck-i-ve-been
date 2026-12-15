import { useCallback, useMemo } from "react";
import useCountryName from "../../i18n/useCountryName";
import { useCitiesContext } from "./Context";

const useCityLabel = () => {
    const countryName = useCountryName();
    const { cities } = useCitiesContext();
    const cityByKey = useMemo(() => new Map(cities.map((city) => [city.key, city])), [cities]);

    const placeLabel = useCallback(
        ({ town, countryCode }: { town: string | null; countryCode: string }) =>
            town ?? countryName(countryCode),
        [countryName]
    );
    const cityLabel = useCallback(
        (cityKey: string) => {
            const city = cityByKey.get(cityKey);
            return city ? placeLabel(city) : "";
        },
        [cityByKey, placeLabel]
    );

    return { cityByKey, cityLabel, placeLabel };
};

export default useCityLabel;
