import type React from "react";
import useI18n from "../../i18n/useI18n";
import { useTimelineContext } from "../../providers/Timeline/Context";
import { useCitiesContext } from "../../providers/Cities/Context";
import FilePicker from "./FilePicker";
import PeriodPicker from "./PeriodPicker";
import Results from "./Results";

const Setup: React.FC<{
    onShowMap: () => void;
    onShare: () => void;
    onShowHelp: () => void;
}> = ({ onShowMap, onShare, onShowHelp }) => {
    const { translate } = useI18n();
    const { visits, error: fileError } = useTimelineContext();
    const {
        cities,
        visibleCities,
        canFindCities,
        findCities,
        loading,
        error: citiesError,
    } = useCitiesContext();

    return (
        <>
            <div className="panel-body">
                <section className="step">
                    <h2>{translate("file_title")}</h2>
                    <FilePicker onShowHelp={onShowHelp} />
                    {fileError && (
                        <p className="notice" role="alert">
                            {translate(fileError)}
                        </p>
                    )}
                </section>

                {visits.length > 0 && (
                    <section className="step">
                        <h2>{translate("period_title")}</h2>
                        <PeriodPicker />
                        {canFindCities && (
                            <button
                                type="button"
                                className="button"
                                disabled={loading}
                                aria-busy={loading}
                                onClick={findCities}
                            >
                                {loading && <span className="spinner" aria-hidden="true" />}
                                {translate("find_cities")}
                            </button>
                        )}
                        {citiesError && (
                            <p className="notice" role="alert">
                                {translate(citiesError)}
                            </p>
                        )}
                    </section>
                )}

                {cities.length > 0 && (
                    <section className="step">
                        <h2>{translate("results_title")}</h2>
                        <Results onShowMap={onShowMap} />
                    </section>
                )}
            </div>

            {cities.length > 0 && (
                <footer className="panel-foot">
                    {visibleCities.length > 0 && (
                        <button
                            type="button"
                            className="button button--quiet"
                            onClick={onShare}
                        >
                            {translate("share")}
                        </button>
                    )}
                    <button type="button" className="button" onClick={onShowMap}>
                        {translate("show_map")}
                    </button>
                </footer>
            )}
        </>
    );
};

export default Setup;
