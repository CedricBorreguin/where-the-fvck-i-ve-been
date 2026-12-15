import type React from "react";
import { useEffect } from "react";
import useI18n from "../../i18n/useI18n";
import useFormat from "../../i18n/useFormat";
import usePlaceCount from "../../i18n/usePlaceCount";
import { useCitiesContext } from "../../providers/Cities/Context";
import useCityLabel from "../../providers/Cities/useCityLabel";
import { countriesByNights, numberStays, type Trip } from "../../timeline/trips";
import { homePointId, stopPointIds } from "../../timeline/routeMarks";
import { DOCKED_PANEL_QUERY, prefersReducedMotion } from "../MapLayer/frame";
import useTripLabels from "../Trip/useTripLabels";
import StopMark from "../Trip/StopMark";
import Icon from "../Icon";

const MAX_FLAGS = 4;
const SCROLL_MS = 420;

const easeOut = (progress: number) => 1 - (1 - progress) ** 3;

// Scrolls the panel so the trip that opens fits, counting the one above it that closes.
const keepInView = (item: HTMLElement, closing: HTMLElement | null) => {
    const body = item.closest<HTMLElement>(".panel-body");
    const pass = item.querySelector<HTMLElement>(".boarding-pass");
    const details = item.querySelector<HTMLElement>(".trip-fold > div");
    if (!body || !pass || !details) return;

    const closingAbove =
        closing && closing !== item && closing.offsetTop < item.offsetTop
            ? closing.querySelector<HTMLElement>(".trip-fold")!.offsetHeight
            : 0;
    const top =
        item.getBoundingClientRect().top -
        body.getBoundingClientRect().top +
        body.scrollTop -
        closingAbove;
    const bottom = top + pass.offsetHeight + details.scrollHeight;
    const from = body.scrollTop;
    let to = from;
    if (bottom > to + body.clientHeight - 10) to = bottom - body.clientHeight + 10;
    if (top < to + 6) to = top - 6;
    to = Math.max(0, to);
    if (Math.abs(to - from) < 2 && !closingAbove) return;

    if (prefersReducedMotion()) {
        body.scrollTop = to;
        return;
    }
    const startedAt = performance.now();
    const step = (now: number) => {
        const progress = Math.min(1, (now - startedAt) / SCROLL_MS);
        body.scrollTop = from + (to - from) * easeOut(progress);
        if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
};

const Flags: React.FC<{ codes: string[] }> = ({ codes }) => {
    const { number } = useFormat();
    const shown = codes.length > MAX_FLAGS ? codes.slice(0, MAX_FLAGS - 1) : codes;
    return (
        <span className="trip-flags">
            {shown.map((code) => (
                <img key={code} src={`/svg-circle-flags/${code.toLowerCase()}.svg`} alt="" />
            ))}
            {codes.length > shown.length && <span>+{number(codes.length - shown.length)}</span>}
        </span>
    );
};

const TripDetails: React.FC<{ trip: Trip }> = ({ trip }) => {
    const { translate } = useI18n();
    const { dateRange, list } = useFormat();
    const { placeLabel } = useCityLabel();
    const labels = useTripLabels();
    const numbers = numberStays(trip);
    const ids = stopPointIds(trip);
    const home = (
        <li className="is-soft" data-stop={homePointId(trip)}>
            <StopMark home />
            <span className="trip-stop-name">{labels.home}</span>
        </li>
    );

    return (
        <div className="trip-details">
            <ol className="trip-stops">
                {home}
                {trip.stops.map((stop, index) => (
                    <li
                        key={`${stop.city.id}-${stop.startMs}`}
                        className={stop.isStay ? undefined : "is-soft"}
                        data-stop={ids[index]}
                    >
                        <StopMark number={stop.isStay ? numbers.get(stop.city.id) : null} />
                        <span className="trip-stop-name">{labels.stop(stop)}</span>
                        <span className="trip-stop-dates">{dateRange(stop.startMs, stop.endMs)}</span>
                    </li>
                ))}
                {home}
            </ol>
            {trip.alsoVisited.length > 0 && (
                <p className="trip-also">
                    <strong>{translate("also_visited")}</strong>{" "}
                    {list(trip.alsoVisited.map((place) => placeLabel(place.city)))}
                </p>
            )}
        </div>
    );
};

const TripList: React.FC<{ onShowMap: () => void }> = ({ onShowMap }) => {
    const { translate } = useI18n();
    const { days, dateRange } = useFormat();
    const placeCount = usePlaceCount();
    const labels = useTripLabels();
    const { summary, selectedTrip, selectTrip } = useCitiesContext();

    useEffect(() => () => selectTrip(null), [selectTrip]);

    if (summary.trips.length === 0) {
        return <p className="empty">{translate("no_trips")}</p>;
    }

    const toggle = (trip: Trip, item: HTMLElement) => {
        if (trip === selectedTrip) {
            selectTrip(null);
            return;
        }
        keepInView(item, item.parentElement!.querySelector(".is-open"));
        selectTrip(trip);
        if (!window.matchMedia(DOCKED_PANEL_QUERY).matches) onShowMap();
    };

    return (
        <ol className="trips">
            {summary.trips.map((trip) => {
                const isOpen = trip === selectedTrip;
                const countries = countriesByNights(trip);
                const { cityCount, countryCount } = placeCount(trip.cities);
                return (
                    <li key={trip.startMs} className={isOpen ? "is-open" : undefined}>
                        <button
                            type="button"
                            className="boarding-pass"
                            aria-expanded={isOpen}
                            onClick={(event) => toggle(trip, event.currentTarget.parentElement!)}
                        >
                            <span className="pass-top">
                                {dateRange(trip.startMs, trip.endMs)}
                                <span>{days(trip.days)}</span>
                            </span>
                            <span className="pass-route">
                                <span className="pass-end">
                                    <small>{translate("trip_from")}</small>
                                    {labels.home}
                                </span>
                                <span className="pass-line">
                                    <span>
                                        <Icon
                                            name={trip.legs.some((leg) => leg.flown) ? "plane" : "car"}
                                        />
                                    </span>
                                </span>
                                <span className="pass-end">
                                    <small>{translate("trip_to")}</small>
                                    {labels.destination(trip)}
                                </span>
                            </span>
                            <span className="pass-bottom">
                                <span className="pass-size">
                                    {countries.length > 1
                                        ? `${cityCount} · ${countryCount}`
                                        : cityCount}
                                </span>
                                <Flags codes={countries} />
                            </span>
                        </button>
                        <div className="trip-fold" inert={!isOpen}>
                            <div>
                                <TripDetails trip={trip} />
                            </div>
                        </div>
                    </li>
                );
            })}
        </ol>
    );
};

export default TripList;
