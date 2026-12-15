import type { Point } from "../../timeline/geo";
import type { RouteMarks, RoutePoint } from "../../timeline/routeMarks";
import type { CityInfo } from "../../timeline/summary";

export type XY = { x: number; y: number };
export type Box = { left: number; top: number; right: number; bottom: number };

export type LabelSpot = { dx: number; dy: number };
export type LaidPoint = RoutePoint & XY & { label: LabelSpot | null };
export type LaidArc = {
    toId: string;
    from: XY;
    control: XY | null;
    to: XY;
    trail: XY[];
    length: number;
    flown: boolean;
    plane: (XY & { angle: number }) | null;
};
export type LaidSide = XY & { city: CityInfo };
export type RouteLayout = { points: LaidPoint[]; arcs: LaidArc[]; sides: LaidSide[] };

type LayoutOptions = {
    toScreen: (point: Point) => XY;
    frame: Box;
    maxLabeledPoints: number;
    labelWidth: (point: RoutePoint) => number;
};

const LABEL_HEIGHT = 16;
const LABEL_ASCENT = 12;
const PLANE_SPOTS = [0.45, 0.55, 0.35, 0.65, 0.25, 0.75, 0.15, 0.85, 0.1, 0.9, 0.06, 0.94];

const isBig = (point: RoutePoint) => point.kind !== "pass";
const radiusOf = (point: RoutePoint) => (isBig(point) ? 13 : 6);

// Points closer than their markers are wide are pushed apart; home stays where it is.
const spread = (points: LaidPoint[]) => {
    const minDistance = (a: RoutePoint, b: RoutePoint) =>
        isBig(a) && isBig(b) ? 23 : isBig(a) || isBig(b) ? 17 : 10;
    for (let round = 0; round < 40; round++) {
        for (let i = 0; i < points.length; i++) {
            for (let j = i + 1; j < points.length; j++) {
                const a = points[i];
                const b = points[j];
                const min = minDistance(a, b);
                let dx = b.x - a.x;
                let dy = b.y - a.y;
                let distance = Math.hypot(dx, dy);
                if (distance >= min) continue;
                if (distance < 0.01) [dx, dy, distance] = [1, 0, 1];
                const push = (min - distance) / 2;
                const ux = (dx / distance) * push;
                const uy = (dy / distance) * push;
                if (a.kind === "home") {
                    b.x += ux * 2;
                    b.y += uy * 2;
                } else if (b.kind === "home") {
                    a.x -= ux * 2;
                    a.y -= uy * 2;
                } else {
                    a.x -= ux;
                    a.y -= uy;
                    b.x += ux;
                    b.y += uy;
                }
            }
        }
    }
};

const isInside = (box: Box, { x, y }: XY) =>
    x > box.left && x < box.right && y > box.top && y < box.bottom;
const overlaps = (a: Box, b: Box) =>
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const boxAround = ({ x, y }: XY, radius: number): Box => ({
    left: x - radius,
    top: y - radius,
    right: x + radius,
    bottom: y + radius,
});

const layOutArcs = (points: LaidPoint[], marks: RouteMarks, frame: Box): LaidArc[] => {
    const byId = new Map(points.map((point) => [point.id, point]));
    const middle = {
        x: points.reduce((total, point) => total + point.x, 0) / points.length,
        y: points.reduce((total, point) => total + point.y, 0) / points.length,
    };
    const planeArea: Box = {
        left: frame.left + 12,
        top: frame.top + 12,
        right: frame.right - 12,
        bottom: frame.bottom - 12,
    };
    const drawn = new Set<string>();
    const sideByPair = new Map<string, number>();
    const arcs: LaidArc[] = [];

    for (const leg of marks.legs) {
        const a = byId.get(leg.fromId)!;
        const b = byId.get(leg.toId)!;
        const pair = [a.id, b.id].sort().join();
        const way = `${a.id}>${b.id}`;
        // A drive back on the same road is the same line; a flight back gets its own curve.
        if (a === b || drawn.has(way) || (!leg.flown && drawn.has(pair))) continue;
        const isReturn = drawn.has(pair);
        drawn.add(pair).add(way);

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const length = Math.hypot(dx, dy);
        const bow = leg.flown ? Math.min(length * 0.2, 70 + length * 0.1) : 0;
        const control = (side: number) => ({
            x: (a.x + b.x) / 2 + ((side * dy) / length) * bow,
            y: (a.y + b.y) / 2 - ((side * dx) / length) * bow,
        });
        const awayFromMiddle = (side: number) =>
            Math.hypot(control(side).x - middle.x, control(side).y - middle.y);
        // Flights bow away from the middle of the trip; a flight back keeps the same side, so it
        // curves the other way and both stay visible.
        const side = isReturn
            ? sideByPair.get(pair)!
            : awayFromMiddle(1) >= awayFromMiddle(-1)
              ? 1
              : -1;
        sideByPair.set(pair, side);
        const c = control(side);
        const at = (q: number): XY => {
            const e = 1 - q;
            return {
                x: e * e * a.x + 2 * e * q * c.x + q * q * b.x,
                y: e * e * a.y + 2 * e * q * c.y + q * q * b.y,
            };
        };

        let plane: LaidArc["plane"] = null;
        if (leg.flown && length > 44) {
            const taken = [
                ...arcs.flatMap((arc) => (arc.plane ? [{ ...arc.plane, clearance: 24 }] : [])),
                ...points.map((point) => ({ ...point, clearance: isBig(point) ? 24 : 18 })),
            ];
            for (const q of PLANE_SPOTS) {
                const spot = at(q);
                if (!isInside(planeArea, spot)) continue;
                if (taken.some((other) => Math.hypot(other.x - spot.x, other.y - spot.y) < other.clearance)) {
                    continue;
                }
                const e = 1 - q;
                const angle = Math.atan2(
                    2 * e * (c.y - a.y) + 2 * q * (b.y - c.y),
                    2 * e * (c.x - a.x) + 2 * q * (b.x - c.x)
                );
                plane = { ...spot, angle: (angle * 180) / Math.PI };
                break;
            }
        }

        const steps = Math.max(1, Math.ceil(length / 6));
        arcs.push({
            toId: b.id,
            from: a,
            control: leg.flown ? c : null,
            to: b,
            trail: Array.from({ length: steps + 1 }, (_, step) => at(step / steps)),
            length,
            flown: leg.flown,
            plane,
        });
    }
    return arcs;
};

const placeLabels = (
    points: LaidPoint[],
    sides: LaidSide[],
    arcs: LaidArc[],
    frame: Box,
    labelWidth: LayoutOptions["labelWidth"]
) => {
    const taken: Box[] = [
        ...arcs.flatMap((arc) => (arc.plane ? [boxAround(arc.plane, 10)] : [])),
        ...points.map((point) => boxAround(point, radiusOf(point))),
        ...sides.map((side) => boxAround(side, 6)),
    ];
    const trail = arcs.flatMap((arc) => arc.trail);
    const area: Box = {
        left: frame.left + 4,
        top: frame.top + 4,
        right: frame.right - 4,
        bottom: frame.bottom - 4,
    };

    const named = points
        .filter((point) => point.kind !== "home")
        .sort((a, b) => Number(isBig(b)) - Number(isBig(a)));
    for (const point of named) {
        const width = labelWidth(point);
        const r = point.kind === "stay" ? 17 : 11;
        const { x, y } = point;
        // Left edge and baseline: right, left, below, above, then hanging off the marker's corner.
        const spots: [number, number][] = [
            [x + r, y + 5],
            [x - r - width, y + 5],
            [x - width / 2, y + r + 11],
            [x - width / 2, y - r - 1],
            [x - 8, y - r - 1],
            [x - 8, y + r + 11],
        ];
        let best: { box: Box; crossings: number } | null = null;
        for (const [left, baseline] of spots) {
            const box = {
                left,
                top: baseline - LABEL_ASCENT,
                right: left + width,
                bottom: baseline - LABEL_ASCENT + LABEL_HEIGHT,
            };
            const fits =
                box.left >= area.left &&
                box.right <= area.right &&
                box.top >= area.top &&
                box.bottom <= area.bottom;
            if (!fits || taken.some((other) => overlaps(other, box))) continue;
            const crossings = trail.filter((spot) => isInside(box, spot)).length;
            if (!best || crossings < best.crossings) best = { box, crossings };
        }
        if (best) {
            taken.push(best.box);
            point.label = { dx: best.box.left - x, dy: best.box.top - y };
        }
    }
};

export const layOutRoute = (marks: RouteMarks, options: LayoutOptions): RouteLayout => {
    const { toScreen, frame, maxLabeledPoints, labelWidth } = options;
    const points: LaidPoint[] = marks.points.map((point) => ({
        ...point,
        ...toScreen(point),
        label: null,
    }));
    spread(points);
    const arcs = layOutArcs(points, marks, frame);
    const sides = marks.sides.map((side) => ({ city: side.city, ...toScreen(side) }));
    if (points.length <= maxLabeledPoints) placeLabels(points, sides, arcs, frame, labelWidth);
    return { points, arcs, sides };
};

export type EntryTimes = {
    arcs: { delay: number; duration: number }[];
    pointDelay: (id: string) => number;
    end: number;
};

// The route draws itself from home, one leg after another, each point appearing as the line reaches it.
export const entryTimes = (layout: RouteLayout, homeId: string): EntryTimes => {
    const total = layout.arcs.reduce((sum, arc) => sum + arc.length + 60, 0) || 1;
    const duration = Math.min(2, 0.5 + layout.arcs.length * 0.16);
    let at = 0.45;
    const reached = new Map([[homeId, at - 0.15]]);
    const arcs = layout.arcs.map((arc) => {
        const time = { delay: at, duration: ((arc.length + 60) / total) * duration };
        at += time.duration;
        if (!reached.has(arc.toId)) reached.set(arc.toId, at - 0.06);
        return time;
    });
    return { arcs, pointDelay: (id) => reached.get(id) ?? at, end: at };
};
