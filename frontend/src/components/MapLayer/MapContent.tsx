import type React from "react";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import { useCitiesContext } from "../../providers/Cities/Context";
import useCityLabel from "../../providers/Cities/useCityLabel";
import useI18n from "../../i18n/useI18n";
import { buildRouteMarks, type RoutePoint } from "../../timeline/routeMarks";
import type { Point } from "../../timeline/geo";
import {
    FLY_SECONDS,
    MAP_PADDING,
    MAX_FIT_ZOOM,
    mapInsets,
    prefersReducedMotion,
    type Insets,
} from "./frame";
import FrameControl from "./FrameControl";
import Places from "./Places";
import TripRoute from "./TripRoute";

const MapContent: React.FC<{ panelOpen: boolean }> = ({ panelOpen }) => {
    const map = useMap();
    const { translate } = useI18n();
    const { visibleCities, selectedTrip, summary } = useCitiesContext();
    const { placeLabel } = useCityLabel();
    const insets = useRef<Insets>({ left: 0, top: 0, right: 0, bottom: 0 });
    const showedTrip = useRef(false);
    const isMoving = useRef(false);
    const tripCardShown = selectedTrip !== null && !panelOpen;

    const marks = useMemo(
        () =>
            selectedTrip && summary.homeCenter
                ? buildRouteMarks(selectedTrip, summary.homeCenter)
                : null,
        [selectedTrip, summary.homeCenter]
    );

    const homeName = summary.home ? placeLabel(summary.home) : translate("home");
    const nameOf = useCallback(
        (point: RoutePoint) => (point.city ? placeLabel(point.city) : homeName),
        [placeLabel, homeName]
    );

    const frame = useCallback(
        (fly: boolean) => {
            const hidden = mapInsets(panelOpen, tripCardShown);
            insets.current = hidden;
            const points: Point[] = marks
                ? marks.framed
                : visibleCities.flatMap((city) => [
                      { lat: city.minLat, lng: city.minLng },
                      { lat: city.maxLat, lng: city.maxLng },
                  ]);
            if (points.length === 0) return;

            const bounds = L.latLngBounds(points.map(({ lat, lng }): L.LatLngTuple => [lat, lng]));
            const options: L.FitBoundsOptions = {
                paddingTopLeft: [MAP_PADDING + hidden.left, MAP_PADDING + hidden.top],
                paddingBottomRight: [MAP_PADDING + hidden.right, MAP_PADDING + hidden.bottom],
                maxZoom: MAX_FIT_ZOOM,
            };
            if (!fly) map.fitBounds(bounds, options);
            else if (prefersReducedMotion()) map.fitBounds(bounds, { ...options, animate: false });
            else map.flyToBounds(bounds, { ...options, duration: FLY_SECONDS });
        },
        [map, marks, visibleCities, panelOpen, tripCardShown]
    );

    useEffect(() => {
        const start = () => {
            isMoving.current = true;
        };
        const end = () => {
            isMoving.current = false;
        };
        map.on("movestart", start).on("moveend", end);
        return () => {
            map.off("movestart", start).off("moveend", end);
        };
    }, [map]);

    useEffect(() => {
        frame(marks !== null || showedTrip.current);
        showedTrip.current = marks !== null;
    }, [frame, marks]);

    return (
        <>
            {(marks || visibleCities.length > 0) && (
                <FrameControl onFrame={() => frame(marks !== null)} />
            )}
            {marks ? (
                <TripRoute
                    key={marks.points[0].id}
                    marks={marks}
                    insets={insets}
                    isMapMoving={isMoving}
                    nameOf={nameOf}
                />
            ) : (
                <Places />
            )}
        </>
    );
};

export default MapContent;
