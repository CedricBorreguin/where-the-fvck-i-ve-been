import React, { useState } from "react";
import useI18n from "../../i18n/useI18n";
import type { TranslationKey } from "../../i18n/dictionaries/en";
import CityList from "./CityList";
import Summary from "./Summary";
import TripList from "./TripList";

const VIEWS = [
    { label: "cities_title", View: CityList },
    { label: "summary_title", View: Summary },
    { label: "trips_title", View: TripList },
] satisfies { label: TranslationKey; View: React.FC<{ onShowMap: () => void }> }[];

const Results: React.FC<{ onShowMap: () => void }> = ({ onShowMap }) => {
    const { translate } = useI18n();
    const [selected, setSelected] = useState(0);
    const { View } = VIEWS[selected];

    return (
        <>
            <div className="segmented" role="group" aria-label={translate("results_title")}>
                {VIEWS.map((view, index) => (
                    <button
                        key={view.label}
                        type="button"
                        aria-pressed={selected === index}
                        onClick={() => setSelected(index)}
                    >
                        {translate(view.label)}
                    </button>
                ))}
            </div>
            <View onShowMap={onShowMap} />
        </>
    );
};

export default Results;
