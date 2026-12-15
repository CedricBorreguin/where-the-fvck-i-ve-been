import { MAP_TILER_KEY } from "../config";
import { loadImage, STORY_HEIGHT, STORY_WIDTH } from "./canvas";
import type { Projection } from "./projection";

type Context = CanvasRenderingContext2D;
type Tone = { red: number; green: number; blue: number; pixels: number };

// The only style without printed names, which would come in English.
const MAP_STYLE = "aquarelle-v4";
const TILE_SIZE = 512;
const TILE_ENLARGEMENT = 1.9;

const SEAM_REACH = 150;
const SEAM_SAMPLE = 16;
const SEAM_SAMPLE_GAP = 4;
const SEAM_ROWS = 30;
const MIN_SEA_BLUE = 14;

const EDGE_SAMPLE = 6;
const EDGE_SHADES = 4;
const EDGE_BLEND = 0.03;

export const MAP_ATTRIBUTION = "© MapTiler © OpenStreetMap contributors";

const drawTiles = async (context: Context, { worldSize, origin }: Projection) => {
    const zoom = Math.max(0, Math.round(Math.log2(worldSize / TILE_SIZE / TILE_ENLARGEMENT)));
    const tileCount = 2 ** zoom;
    const tileSize = worldSize / tileCount;

    const columnAt = (x: number) => Math.floor((x - origin.x) / tileSize);
    const rowAt = (y: number) =>
        Math.min(tileCount - 1, Math.max(0, Math.floor((y - origin.y) / tileSize)));
    const tiles: { column: number; row: number }[] = [];
    for (let row = rowAt(0); row <= rowAt(STORY_HEIGHT); row++) {
        for (let column = columnAt(0); column <= columnAt(STORY_WIDTH); column++) {
            tiles.push({ column, row });
        }
    }

    const images = await Promise.all(
        tiles.map(({ column, row }) => {
            const wrappedColumn = ((column % tileCount) + tileCount) % tileCount;
            return loadImage(
                `https://api.maptiler.com/maps/${MAP_STYLE}/${zoom}/${wrappedColumn}/${row}@2x.png?key=${MAP_TILER_KEY}`
            );
        })
    );
    if (images.includes(null)) throw new Error("The map could not be loaded");

    const size = Math.ceil(tileSize) + 1;
    tiles.forEach(({ column, row }, index) => {
        const x = Math.floor(origin.x + column * tileSize);
        const y = Math.floor(origin.y + row * tileSize);
        context.drawImage(images[index]!, x, y, size, size);
    });
};

const addTones = (tones: Tone[]): Tone =>
    tones.reduce((total, tone) => ({
        red: total.red + tone.red,
        green: total.green + tone.green,
        blue: total.blue + tone.blue,
        pixels: total.pixels + tone.pixels,
    }));

// The painted sea changes tone at the 180° meridian, so both sides are brought to the same one.
const blendSeam = (context: Context, seam: number) => {
    const left = Math.max(0, seam - SEAM_REACH);
    const right = Math.min(STORY_WIDTH, seam + SEAM_REACH);
    const sampleReach = SEAM_SAMPLE + SEAM_SAMPLE_GAP;
    if (seam - left <= sampleReach || right - seam <= sampleReach) return;

    const image = context.getImageData(left, 0, right - left, STORY_HEIGHT);
    const { data, width } = image;
    const middle = seam - left;
    const isSea = (at: number) => data[at + 2] - data[at] > MIN_SEA_BLUE;

    const seaTone = (y: number, fromX: number): Tone => {
        const tone = { red: 0, green: 0, blue: 0, pixels: 0 };
        for (let x = fromX; x < fromX + SEAM_SAMPLE; x++) {
            const at = (y * width + x) * 4;
            if (!isSea(at)) continue;
            tone.red += data[at];
            tone.green += data[at + 1];
            tone.blue += data[at + 2];
            tone.pixels++;
        }
        return tone;
    };
    const rows = Array.from({ length: STORY_HEIGHT }, (_, y) => ({
        west: seaTone(y, middle - sampleReach),
        east: seaTone(y, middle + SEAM_SAMPLE_GAP),
    }));

    for (let y = 0; y < STORY_HEIGHT; y++) {
        const nearRows = rows.slice(Math.max(0, y - SEAM_ROWS), y + SEAM_ROWS + 1);
        const west = addTones(nearRows.map((row) => row.west));
        const east = addTones(nearRows.map((row) => row.east));
        if (west.pixels === 0 || east.pixels === 0) continue;

        const halfway = (["red", "green", "blue"] as const).map(
            (channel) => (east[channel] / east.pixels - west[channel] / west.pixels) / 2
        );
        for (let x = 0; x < width; x++) {
            const at = (y * width + x) * 4;
            if (!isSea(at)) continue;
            const closeness = 1 - Math.abs(x - middle) / SEAM_REACH;
            const strength = closeness * closeness * (3 - 2 * closeness);
            const direction = x < middle ? 1 : -1;
            halfway.forEach((shift, channel) => {
                data[at + channel] += direction * shift * strength;
            });
        }
    }
    context.putImageData(image, left, 0);
};

const blendSeams = (context: Context, { worldSize, origin }: Projection) => {
    const firstSeam = origin.x - Math.ceil(origin.x / worldSize) * worldSize;
    for (let seam = firstSeam; seam < STORY_WIDTH; seam += worldSize) {
        blendSeam(context, Math.floor(seam));
    }
};

const averageColors = (context: Context, y: number): string[] => {
    const partWidth = STORY_WIDTH / EDGE_SHADES;
    return Array.from({ length: EDGE_SHADES }, (_, part) => {
        const { data } = context.getImageData(part * partWidth, y, partWidth, EDGE_SAMPLE);
        const total = [0, 0, 0];
        for (let at = 0; at < data.length; at += 4) {
            total.forEach((_, channel) => (total[channel] += data[at + channel]));
        }
        const channels = total.map((sum) => Math.round(sum / (data.length / 4)));
        return `rgb(${channels.join(" ")})`;
    });
};

// There are no tiles past the poles: the colors at the edge of the map go on to the edge of the image.
const extendPastPole = (context: Context, edgeY: number, blend: number, sampleY: number) => {
    const layer = document.createElement("canvas");
    layer.width = STORY_WIDTH;
    layer.height = STORY_HEIGHT;
    const layerContext = layer.getContext("2d")!;

    const shades = layerContext.createLinearGradient(0, 0, STORY_WIDTH, 0);
    averageColors(context, sampleY).forEach((color, part) =>
        shades.addColorStop((part + 0.5) / EDGE_SHADES, color)
    );
    layerContext.fillStyle = shades;
    layerContext.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);

    const fade = layerContext.createLinearGradient(0, edgeY, 0, edgeY + blend);
    fade.addColorStop(0, "#000");
    fade.addColorStop(1, "#0000");
    layerContext.globalCompositeOperation = "destination-in";
    layerContext.fillStyle = fade;
    layerContext.fillRect(0, 0, STORY_WIDTH, STORY_HEIGHT);
    context.drawImage(layer, 0, 0);
};

const extendPastPoles = (context: Context, { worldSize, origin }: Projection) => {
    const blend = worldSize * EDGE_BLEND;
    const north = Math.ceil(origin.y);
    const south = Math.floor(origin.y + worldSize);
    if (north > 0) extendPastPole(context, north, blend, north + 2);
    if (south < STORY_HEIGHT) extendPastPole(context, south, -blend, south - 2 - EDGE_SAMPLE);
};

export const drawPaintedMap = async (context: Context, projection: Projection) => {
    await drawTiles(context, projection);
    blendSeams(context, projection);
    extendPastPoles(context, projection);
};
