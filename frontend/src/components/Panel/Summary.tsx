import type React from "react";
import useI18n from "../../i18n/useI18n";
import useFormat from "../../i18n/useFormat";
import { useCitiesContext } from "../../providers/Cities/Context";
import useCityLabel from "../../providers/Cities/useCityLabel";
import useHighlights from "../../providers/Cities/useHighlights";
import { TRANSPORT_MODES } from "../../timeline/parseTimeline";

const Summary: React.FC = () => {
    const { translate } = useI18n();
    const { days, kilometers } = useFormat();
    const { summary } = useCitiesContext();
    const { cityLabel } = useCityLabel();
    const { counts, distance, farthest, topCities } = useHighlights();
    const stats = [...counts, distance, farthest].filter((stat) => stat !== null);

    const transport = TRANSPORT_MODES.map((transportMode) => ({
        mode: transportMode,
        km: summary.kmByMode[transportMode],
    }))
        .filter(({ km }) => km >= 1)
        .sort((a, b) => b.km - a.km);
    const longestKm = transport[0]?.km ?? 0;

    return (
        <div className="summary">
            <dl className="stats">
                {stats.map((stat) => (
                    <div key={stat.label}>
                        <dt>{stat.label}</dt>
                        <dd>{stat.value}</dd>
                        {stat.detail && <dd className="stat-detail">{stat.detail}</dd>}
                    </div>
                ))}
            </dl>

            {topCities.length > 0 && (
                <section>
                    <h3>{translate("top_cities")}</h3>
                    <ol className="ranking">
                        {topCities.map((city) => (
                            <li key={city.key}>
                                <img
                                    src={`/svg-circle-flags/${city.countryCode.toLowerCase()}.svg`}
                                    alt=""
                                />
                                <span>{cityLabel(city.key)}</span>
                                <span className="ranking-value">{days(city.days)}</span>
                            </li>
                        ))}
                    </ol>
                </section>
            )}

            {transport.length > 0 && (
                <section>
                    <h3>{translate("transport_title")}</h3>
                    <ul className="bars">
                        {transport.map(({ mode: transportMode, km }) => (
                            <li key={transportMode}>
                                <span>{translate(`mode_${transportMode}`)}</span>
                                <span className="bars-value">{kilometers(km)}</span>
                                <span
                                    className="bars-track"
                                    style={{ "--share": km / longestKm } as React.CSSProperties}
                                />
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
};

export default Summary;
