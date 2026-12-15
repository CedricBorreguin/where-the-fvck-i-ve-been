import type { Rect } from "./canvas";

const MAX_WORLD_SIZE = 512 * 2 ** 8;
// The map ends here, short of the poles.
const LAST_LATITUDE = 85;
const EDGE_GAP = 56;

export type MapPoint = { lat: number; lng: number };
export type Position = { x: number; y: number };
export type Project = (point: MapPoint) => Position;
export type Projection = { worldSize: number; origin: Position; project: Project };

const toWorld = ({ lat, lng }: MapPoint): Position => {
    const latitude = (Math.max(-LAST_LATITUDE, Math.min(LAST_LATITUDE, lat)) * Math.PI) / 180;
    return {
        x: (lng + 180) / 360,
        y: (1 - Math.log(Math.tan(latitude) + 1 / Math.cos(latitude)) / Math.PI) / 2,
    };
};

// The narrowest span that holds every point may cross the 180° meridian, as from Mexico to Japan.
const findWestEdge = (xs: number[]): number => {
    const sorted = [...xs].sort((a, b) => a - b);
    let westEdge = sorted[0];
    let widestGap = sorted[0] + 1 - sorted[sorted.length - 1];
    for (let index = 1; index < sorted.length; index++) {
        const gap = sorted[index] - sorted[index - 1];
        if (gap > widestGap) {
            widestGap = gap;
            westEdge = sorted[index];
        }
    }
    return westEdge;
};

export const fitPoints = (points: MapPoint[], focus: Rect, frameWidth: number): Projection => {
    const positions = points.map(toWorld);
    const westEdge = findWestEdge(positions.map(({ x }) => x));
    const unwrapX = (x: number) => (x < westEdge ? x + 1 : x);

    const xs = positions.map(({ x }) => unwrapX(x));
    const ys = positions.map(({ y }) => y);
    const [left, right] = [Math.min(...xs), Math.max(...xs)];
    const [top, bottom] = [Math.min(...ys), Math.max(...ys)];

    const fullWorldSize = Math.min(frameWidth, (frameWidth - EDGE_GAP * 2) / (right - left));
    const worldSize = Math.min(
        Math.max(fullWorldSize, focus.width / (right - left)),
        focus.height / (bottom - top),
        MAX_WORLD_SIZE
    );
    const origin = {
        x: focus.x + focus.width / 2 - ((left + right) / 2) * worldSize,
        y: focus.y + focus.height / 2 - ((top + bottom) / 2) * worldSize,
    };
    const project: Project = (point) => {
        const { x, y } = toWorld(point);
        return { x: origin.x + unwrapX(x) * worldSize, y: origin.y + y * worldSize };
    };
    return { worldSize, origin, project };
};
