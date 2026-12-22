import type React from "react";
import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import type { RouteMarks, RoutePoint } from "../../timeline/routeMarks";
import { entryTimes, layOutRoute, type EntryTimes, type RouteLayout, type XY } from "./routeLayout";
import type { Insets } from "./frame";

const NARROW_MAP_WIDTH = 600;
const HOVERED = "is-hovered";

let measureContext: CanvasRenderingContext2D | null = null;
const measureLabel = (text: string, bold: boolean) => {
    measureContext ??= document.createElement("canvas").getContext("2d");
    if (!measureContext) return text.length * 7.4;
    measureContext.font = `${bold ? 700 : 500} 13px ${getComputedStyle(document.body).fontFamily}`;
    return Math.ceil(measureContext.measureText(text).width) + 4;
};

const escapeHtml = (text: string) =>
    text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const timing = (delay: number, duration?: number) =>
    `--delay: ${delay.toFixed(2)}s;${duration === undefined ? "" : ` --duration: ${duration.toFixed(2)}s;`}`;

const markerZ = (point: RoutePoint) =>
    point.kind === "stay" ? 20000 - point.number! : point.kind === "home" ? 10000 : 0;

const SVG_NS = "http://www.w3.org/2000/svg";

// Lines are true curves on a sheet larger than the map, so panning doesn't show where they end.
const drawLines = (layers: L.LayerGroup, map: L.Map, layout: RouteLayout, times: EntryTimes | null) => {
    const size = map.getSize();
    const margin = Math.max(size.x, size.y) / 2;
    // The sheet is placed by latitude, and the map ends at about 85° north and south:
    // a sheet reaching past that would be squeezed to fit.
    const sheet = {
        left: -margin,
        top: Math.max(-margin, map.latLngToContainerPoint([90, 0]).y),
        right: size.x + margin,
        bottom: Math.min(size.y + margin, map.latLngToContainerPoint([-90, 0]).y),
    };
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${sheet.right - sheet.left} ${sheet.bottom - sheet.top}`);
    svg.setAttribute("preserveAspectRatio", "none");
    const entering = times ? " is-entering" : "";
    const at = ({ x, y }: XY) => `${(x - sheet.left).toFixed(1)} ${(y - sheet.top).toFixed(1)}`;
    const add = (tag: string, attributes: Record<string, string>) => {
        const element = document.createElementNS(SVG_NS, tag);
        for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
        svg.append(element);
    };

    for (const kind of ["halo", "line"]) {
        layout.arcs.forEach((arc, index) =>
            add("path", {
                class: `route-${kind}${entering}`,
                d: arc.control
                    ? `M${at(arc.from)}Q${at(arc.control)} ${at(arc.to)}`
                    : `M${at(arc.from)}L${at(arc.to)}`,
                pathLength: "1",
                style: times ? timing(times.arcs[index].delay, times.arcs[index].duration) : "",
            })
        );
    }
    for (const side of layout.sides) {
        add("circle", {
            class: `route-side${entering}`,
            cx: (side.x - sheet.left).toFixed(1),
            cy: (side.y - sheet.top).toFixed(1),
            r: "4",
            style: times ? timing(times.end) : "",
        });
    }

    const bounds = L.latLngBounds(
        map.containerPointToLatLng([sheet.left, sheet.top]),
        map.containerPointToLatLng([sheet.right, sheet.bottom])
    );
    L.svgOverlay(svg, bounds, { interactive: false }).addTo(layers);
};

const drawRoute = (
    layers: L.LayerGroup,
    map: L.Map,
    layout: RouteLayout,
    nameOf: (point: RoutePoint) => string,
    times: EntryTimes | null
) => {
    const toLatLng = ({ x, y }: XY) => map.containerPointToLatLng([x, y]);
    const entering = times ? " is-entering" : "";
    drawLines(layers, map, layout, times);

    layout.arcs.forEach((arc, index) => {
        if (!arc.plane) return;
        const delay = times ? times.arcs[index].delay + times.arcs[index].duration * 0.6 : 0;
        L.marker(toLatLng(arc.plane), {
            icon: L.divIcon({
                className: "route-marker",
                html: `<span class="route-plane${entering}" style="rotate: ${arc.plane.angle.toFixed(1)}deg; ${timing(delay)}"><span class="icon" style="--icon: url(/icons/plane.svg)"></span></span>`,
                iconSize: [0, 0],
            }),
            interactive: false,
            keyboard: false,
            zIndexOffset: -10000,
        }).addTo(layers);
    });

    for (const point of layout.points) {
        const name = escapeHtml(nameOf(point));
        const delay = times ? times.pointDelay(point.id) : 0;
        const mark =
            point.kind === "home"
                ? '<span class="icon" style="--icon: url(/icons/home.svg)"></span>'
                : (point.number ?? "");
        const label = point.label
            ? `<span class="route-label route-label--${point.kind}${entering}" style="left: ${point.label.dx.toFixed(1)}px; top: ${point.label.dy.toFixed(1)}px; ${timing(delay + 0.1)}">${name}</span>`
            : "";
        L.marker(toLatLng(point), {
            icon: L.divIcon({
                className: "route-marker",
                html: `<span class="route-point route-point--${point.kind}${entering}" data-stop="${escapeHtml(point.id)}" title="${name}" style="${timing(delay)}">${mark}</span>${label}`,
                iconSize: [0, 0],
            }),
            keyboard: false,
            zIndexOffset: markerZ(point),
        }).addTo(layers);
    }
};

// Points in the list and on the map that stand for the same place light up together.
const highlightStop = (event: PointerEvent) => {
    const target = event.target instanceof Element ? event.target.closest("[data-stop]") : null;
    const stopId = target?.getAttribute("data-stop") ?? null;
    for (const element of document.querySelectorAll("[data-stop]")) {
        element.classList.toggle(HOVERED, element.getAttribute("data-stop") === stopId);
    }
};

// Redrawing while the route draws itself carries on from where it was.
const skipAhead = (times: EntryTimes, seconds: number): EntryTimes => ({
    arcs: times.arcs.map(({ delay, duration }) => ({ delay: delay - seconds, duration })),
    pointDelay: (id) => times.pointDelay(id) - seconds,
    end: times.end - seconds,
});

const TripRoute: React.FC<{
    marks: RouteMarks;
    insets: React.RefObject<Insets>;
    isMapMoving: React.RefObject<boolean>;
    nameOf: (point: RoutePoint) => string;
}> = ({ marks, insets, isMapMoving, nameOf }) => {
    const map = useMap();

    useEffect(() => {
        const layers = L.layerGroup().addTo(map);
        const homeId = marks.points[0].id;
        let entry: { times: EntryTimes; startedAt: number } | null = null;

        const draw = () => {
            const size = map.getSize();
            const hidden = insets.current;
            const layout = layOutRoute(marks, {
                toScreen: (point) => map.latLngToContainerPoint([point.lat, point.lng]),
                frame: {
                    left: hidden.left,
                    top: hidden.top,
                    right: size.x - hidden.right,
                    bottom: size.y - hidden.bottom,
                },
                maxLabeledPoints: size.x < NARROW_MAP_WIDTH ? 5 : 9,
                labelWidth: (point) => measureLabel(nameOf(point), point.kind === "stay"),
            });
            entry ??= { times: entryTimes(layout, homeId), startedAt: performance.now() };
            const elapsed = (performance.now() - entry.startedAt) / 1000;
            layers.clearLayers();
            drawRoute(
                layers,
                map,
                layout,
                nameOf,
                elapsed < entry.times.end + 0.5 ? skipAhead(entry.times, elapsed) : null
            );
        };

        map.on("moveend", draw);
        // The map usually flies to the trip first; draw right away only if it stays put.
        const timer = window.setTimeout(() => {
            if (!isMapMoving.current && !entry) draw();
        });
        return () => {
            window.clearTimeout(timer);
            map.off("moveend", draw);
            layers.remove();
        };
    }, [map, marks, insets, isMapMoving, nameOf]);

    useEffect(() => {
        document.addEventListener("pointerover", highlightStop);
        return () => {
            document.removeEventListener("pointerover", highlightStop);
            for (const element of document.querySelectorAll(`.${HOVERED}`)) {
                element.classList.remove(HOVERED);
            }
        };
    }, []);

    return null;
};

export default TripRoute;
