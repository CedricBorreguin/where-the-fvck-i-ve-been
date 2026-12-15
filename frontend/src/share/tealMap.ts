import { COLORS, fillCircle, STORY_HEIGHT, STORY_WIDTH, withShadow, type Rect } from "./canvas";
import { drawPaintedMap } from "./paintedMap";
import { fitPoints, type MapPoint, type Position } from "./projection";

type Context = CanvasRenderingContext2D;
type Color = [red: number, green: number, blue: number];
type Shades = { from: Color; to: Color; darkest: number; lightest: number };
type Fade = { clearY: number; tealY: number; veil: number };
type Dot = Position & { cityCount: number };

const WATER: Shades = { from: [0, 74, 78], to: [58, 160, 156], darkest: 0.62, lightest: 0.92 };
const LAND: Shades = { from: [176, 214, 206], to: [244, 251, 248], darkest: 0.72, lightest: 0.96 };
const FADE_STEPS = 16;

const DOT_RADIUS = 13;
const DOT_GROWTH = 4.5;
const DOT_BORDER = 4;
const DOT_SHADOW = { color: "rgb(16 58 58 / 45%)", blur: 12, offsetY: 4 };
// Dots may overlap; they only merge when this close, as a share of their radiuses.
const MERGE_DISTANCE = 0.3;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

const shadeFor = ({ from, to, darkest, lightest }: Shades, lightness: number): Color => {
    const amount = clamp((lightness - darkest) / (lightest - darkest));
    return from.map((channel, index) => channel + (to[index] - channel) * amount) as Color;
};

const paintTeal = (context: Context) => {
    const image = context.getImageData(0, 0, STORY_WIDTH, STORY_HEIGHT);
    const { data } = image;
    for (let index = 0; index < data.length; index += 4) {
        const [red, green, blue] = [data[index], data[index + 1], data[index + 2]];
        const lightness = (red * 0.3 + green * 0.59 + blue * 0.11) / 255;
        const wateriness = clamp((blue - red + 6) / 40);
        const water = shadeFor(WATER, lightness);
        const land = shadeFor(LAND, lightness);
        for (let channel = 0; channel < 3; channel++) {
            data[index + channel] = land[channel] + (water[channel] - land[channel]) * wateriness;
        }
    }
    context.putImageData(image, 0, 0);
};

// Multiplying keeps the coastlines visible under the text while the pale land turns dark enough to read on.
const fadeToTeal = (context: Context, { clearY, tealY, veil }: Fade) => {
    const layers = [
        { operation: "multiply", color: "0 128 128", strength: 1 },
        { operation: "source-over", color: "6 100 100", strength: veil },
    ] as const;
    context.save();
    for (const { operation, color, strength } of layers) {
        const gradient = context.createLinearGradient(0, clearY, 0, tealY);
        for (let step = 0; step <= FADE_STEPS; step++) {
            const offset = step / FADE_STEPS;
            const eased = offset * offset * (3 - 2 * offset);
            gradient.addColorStop(offset, `rgb(${color} / ${eased * strength})`);
        }
        context.globalCompositeOperation = operation;
        context.fillStyle = gradient;
        context.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
    }
    context.restore();
};

const radiusOf = ({ cityCount }: Dot) => DOT_RADIUS + DOT_GROWTH * Math.sqrt(cityCount - 1);

const findClosestPair = (dots: Dot[]): [Dot, Dot] | null => {
    let closest: [Dot, Dot] | null = null;
    let smallestGap = 0;
    dots.forEach((dot, index) => {
        for (const other of dots.slice(index + 1)) {
            const distance = Math.hypot(dot.x - other.x, dot.y - other.y);
            const gap = distance - MERGE_DISTANCE * (radiusOf(dot) + radiusOf(other));
            if (gap < smallestGap) {
                smallestGap = gap;
                closest = [dot, other];
            }
        }
    });
    return closest;
};

const mergeDots = (positions: Position[]): Dot[] => {
    let dots = positions.map((position) => ({ ...position, cityCount: 1 }));
    for (let pair = findClosestPair(dots); pair; pair = findClosestPair(dots)) {
        const [a, b] = pair;
        const cityCount = a.cityCount + b.cityCount;
        const merged = {
            x: (a.x * a.cityCount + b.x * b.cityCount) / cityCount,
            y: (a.y * a.cityCount + b.y * b.cityCount) / cityCount,
            cityCount,
        };
        dots = [...dots.filter((dot) => dot !== a && dot !== b), merged];
    }
    return dots;
};

const drawDots = (context: Context, positions: Position[]) => {
    const smallestOnTop = mergeDots(positions).sort((a, b) => b.cityCount - a.cityCount);
    for (const dot of smallestOnTop) {
        const radius = radiusOf(dot);
        withShadow(context, DOT_SHADOW, () =>
            fillCircle(context, dot.x, dot.y, radius + DOT_BORDER, COLORS.white)
        );
        fillCircle(context, dot.x, dot.y, radius, COLORS.ink);
    }
};

export const drawTealMap = async (
    context: Context,
    cities: MapPoint[],
    focus: Rect,
    fades: Fade[]
) => {
    const projection = fitPoints(cities, focus, STORY_WIDTH);
    await drawPaintedMap(context, projection);
    paintTeal(context);
    fades.forEach((fade) => fadeToTeal(context, fade));
    drawDots(context, cities.map(projection.project));
};
