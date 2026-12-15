import type React from "react";
import { useMemo } from "react";
import useI18n from "../../i18n/useI18n";
import useCountryName from "../../i18n/useCountryName";
import { useCitiesContext } from "../../providers/Cities/Context";
import type { City } from "../../timeline/summary";
import useFormat from "../../i18n/useFormat";
import usePlaceCount from "../../i18n/usePlaceCount";
import Icon from "../Icon";

type Country = {
    code: string;
    name: string;
    cities: (City & { label: string })[];
};

const CityList: React.FC = () => {
    const { selectedLang } = useI18n();
    const countryName = useCountryName();
    const { days } = useFormat();
    const { cities, visibleCities, hiddenCityKeys, toggleCity } = useCitiesContext();

    const countries = useMemo(() => {
        const byCode = new Map<string, Country>();
        for (const city of cities) {
            const name = countryName(city.countryCode);
            const country = byCode.get(city.countryCode) ?? {
                code: city.countryCode,
                name,
                cities: [],
            };
            country.cities.push({ ...city, label: city.town ?? name });
            byCode.set(city.countryCode, country);
        }

        const { compare } = new Intl.Collator(selectedLang);
        for (const country of byCode.values()) {
            country.cities.sort((a, b) => compare(a.label, b.label));
        }
        return [...byCode.values()].sort((a, b) => compare(a.name, b.name));
    }, [cities, countryName, selectedLang]);

    const { cityCount, countryCount } = usePlaceCount()(visibleCities);

    return (
        <>
            <p className="city-summary">
                <span>{cityCount}</span>
                <span>{countryCount}</span>
            </p>
            <ul className="country-list">
                {countries.map((country) => (
                    <li key={country.code}>
                        <h3>
                            <img
                                src={`/svg-circle-flags/${country.code.toLowerCase()}.svg`}
                                alt=""
                            />
                            {country.name}
                        </h3>
                        <div className="choices">
                            {country.cities.map((city) => (
                                <button
                                    key={city.key}
                                    type="button"
                                    className="choice choice--city"
                                    aria-pressed={!hiddenCityKeys.has(city.key)}
                                    onClick={() => toggleCity(city.key)}
                                >
                                    <Icon name="check" />
                                    {city.label}
                                    <span className="choice-detail">{days(city.days)}</span>
                                </button>
                            ))}
                        </div>
                    </li>
                ))}
            </ul>
        </>
    );
};

export default CityList;
