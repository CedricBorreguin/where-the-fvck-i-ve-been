import type React from "react";
import { useMemo } from "react";
import { Marker, Popup } from "react-leaflet";
import L from "leaflet";
import { useCitiesContext } from "../../providers/Cities/Context";
import { cityCenter } from "../../timeline/summary";
import useFormat from "../../i18n/useFormat";
import useCountryName from "../../i18n/useCountryName";

const baseIconOptions: Omit<L.IconOptions, "iconUrl"> = {
    shadowUrl: "/shadow.svg",
    iconSize: [50, 50],
    shadowSize: [20, 30],
    iconAnchor: [25, 35],
    shadowAnchor: [10, -10],
    popupAnchor: [0, -30],
};

const Places: React.FC = () => {
    const { visibleCities } = useCitiesContext();
    const countryName = useCountryName();
    const { days, dateRange } = useFormat();

    const icons = useMemo(() => {
        const byCountryCode = new Map<string, L.Icon>();
        for (const { countryCode } of visibleCities) {
            if (!byCountryCode.has(countryCode)) {
                byCountryCode.set(
                    countryCode,
                    L.icon({
                        ...baseIconOptions,
                        iconUrl: `/svg-circle-flags/${countryCode.toLowerCase()}.svg`,
                    })
                );
            }
        }
        return byCountryCode;
    }, [visibleCities]);

    return visibleCities.map((city) => (
        <Marker key={city.key} position={cityCenter(city)} icon={icons.get(city.countryCode)}>
            <Popup minWidth={90}>
                <strong>{city.town ?? countryName(city.countryCode)}</strong>
                {city.town && <span>{countryName(city.countryCode)}</span>}
                <span>
                    {days(city.days)} · {dateRange(city.firstMs, city.lastMs)}
                </span>
            </Popup>
        </Marker>
    ));
};

export default Places;
