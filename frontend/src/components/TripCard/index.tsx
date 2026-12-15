import type React from "react";
import { useEffect, useRef, useState } from "react";
import useI18n from "../../i18n/useI18n";
import useFormat from "../../i18n/useFormat";
import { useCitiesContext } from "../../providers/Cities/Context";
import { numberStays, type Trip } from "../../timeline/trips";
import { stopPointIds } from "../../timeline/routeMarks";
import useTripLabels from "../Trip/useTripLabels";
import StopMark from "../Trip/StopMark";
import Icon from "../Icon";
import "./styles.scss";

const TripCard: React.FC<{ panelOpen: boolean }> = ({ panelOpen }) => {
    const { translate } = useI18n();
    const { dateRange } = useFormat();
    const labels = useTripLabels();
    const { summary, selectedTrip, selectTrip } = useCitiesContext();
    const card = useRef<HTMLElement>(null);
    const previousButton = useRef<HTMLButtonElement>(null);
    const nextButton = useRef<HTMLButtonElement>(null);
    // The last trip stays in the card while it slides away.
    const [trip, setTrip] = useState<Trip | null>(selectedTrip);
    if (selectedTrip && selectedTrip !== trip) setTrip(selectedTrip);
    const isShown = selectedTrip !== null && !panelOpen;

    useEffect(() => {
        const element = card.current;
        if (!isShown || !element) return;
        const root = document.documentElement;
        const observer = new ResizeObserver(() => {
            const space = (element.offsetParent?.clientHeight ?? 0) - element.offsetTop;
            root.style.setProperty("--trip-card-height", `${space}px`);
        });
        observer.observe(element);
        return () => {
            observer.disconnect();
            root.style.removeProperty("--trip-card-height");
        };
    }, [isShown]);

    if (!trip) return null;

    const index = summary.trips.findIndex((other) => other.startMs === trip.startMs);
    const numbers = numberStays(trip);
    const ids = stopPointIds(trip);
    const title = labels.title(trip);

    const go = (step: -1 | 1) => {
        const target = index + step;
        selectTrip(summary.trips[target]);
        const isLast = target === 0 || target === summary.trips.length - 1;
        if (isLast) (step === 1 ? previousButton : nextButton).current?.focus();
    };

    return (
        <section
            ref={card}
            className={`trip-card ${isShown ? "is-shown" : ""}`}
            inert={!isShown}
            aria-label={title}
        >
            <div className="trip-card-head">
                <div>
                    <p className="trip-card-dates">{dateRange(trip.startMs, trip.endMs)}</p>
                    <p className="trip-card-title">{title}</p>
                </div>
                <button
                    type="button"
                    className="round-button round-button--soft"
                    aria-label={translate("close")}
                    onClick={() => selectTrip(null)}
                >
                    <Icon name="close" />
                </button>
            </div>
            <ol key={trip.startMs} className="trip-card-stops" tabIndex={0} aria-label={translate("trip_places")}>
                {trip.stops.map((stop, stopIndex) => (
                    <li
                        key={`${stop.city.id}-${stop.startMs}`}
                        className={stop.isStay ? undefined : "is-soft"}
                        data-stop={ids[stopIndex]}
                    >
                        <StopMark number={stop.isStay ? numbers.get(stop.city.id) : null} />
                        <span className="trip-card-stop">{labels.stop(stop)}</span>
                        <span className="trip-card-when">{dateRange(stop.startMs, stop.endMs)}</span>
                    </li>
                ))}
            </ol>
            <div className="trip-card-nav">
                <button
                    ref={previousButton}
                    type="button"
                    disabled={index <= 0}
                    onClick={() => go(-1)}
                >
                    {translate("previous")}
                </button>
                <button
                    ref={nextButton}
                    type="button"
                    disabled={index < 0 || index >= summary.trips.length - 1}
                    onClick={() => go(1)}
                >
                    {translate("next")}
                </button>
            </div>
        </section>
    );
};

export default TripCard;
