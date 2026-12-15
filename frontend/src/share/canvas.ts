export type Rect = { x: number; y: number; width: number; height: number };

export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;
// Instagram covers the top and the bottom of a story with its own controls.
export const SAFE_AREA: Rect = { x: 72, y: 190, width: 936, height: 1570 };

export const COLORS = {
    teal: "#008080",
    tealDeep: "#0b5c5c",
    ink: "#103a3a",
    inkSoft: "#4a6b6b",
    mint: "#e6f4f2",
    mintLine: "#c4e2de",
    mintBright: "#7ff5e6",
    white: "#ffffff",
};

const FONT_FAMILY = "Ubuntu, system-ui, sans-serif";

type Weight = 400 | 500 | 700;

type TextOptions = {
    size: number;
    weight?: Weight;
    color: string;
    align?: CanvasTextAlign;
    baseline?: CanvasTextBaseline;
    maxWidth?: number;
};

// Fonts arrive in pieces by alphabet, so the browser needs the text to know which ones to load.
export const createStoryCanvas = async (text: string) => {
    await Promise.all(
        [400, 500, 700].map((weight) => document.fonts.load(`${weight} 40px Ubuntu`, text))
    );
    const canvas = document.createElement("canvas");
    canvas.width = STORY_WIDTH;
    canvas.height = STORY_HEIGHT;
    return { canvas, context: canvas.getContext("2d")! };
};

export const loadImage = (url: string): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = url;
    });

export const measureText = (
    context: CanvasRenderingContext2D,
    value: string,
    size: number,
    weight: Weight
): number => {
    context.font = `${weight} ${size}px ${FONT_FAMILY}`;
    return context.measureText(value).width;
};

export const drawText = (
    context: CanvasRenderingContext2D,
    value: string,
    x: number,
    y: number,
    {
        size,
        weight = 400,
        color,
        align = "left",
        baseline = "alphabetic",
        maxWidth = Infinity,
    }: TextOptions
) => {
    const width = measureText(context, value, size, weight);
    if (width > maxWidth) {
        context.font = `${weight} ${Math.floor((size * maxWidth) / width)}px ${FONT_FAMILY}`;
    }
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
};

type FitOptions = { size: number; minSize: number; weight: Weight; maxWidth: number };

export const fitLine = (
    context: CanvasRenderingContext2D,
    value: string,
    { size, minSize, weight, maxWidth }: FitOptions
): { size: number; text: string } => {
    const width = measureText(context, value, size, weight);
    const fittedSize = Math.max(minSize, Math.min(size, Math.floor((size * maxWidth) / width)));
    if (measureText(context, value, fittedSize, weight) <= maxWidth) {
        return { size: fittedSize, text: value };
    }
    const characters = [...value];
    let text = value;
    do {
        characters.pop();
        text = `${characters.join("").trimEnd()}…`;
    } while (characters.length > 1 && measureText(context, text, fittedSize, weight) > maxWidth);
    return { size: fittedSize, text };
};

export const fitTwoLines = (
    context: CanvasRenderingContext2D,
    value: string,
    { size, minSize, weight, maxWidth }: FitOptions
): { size: number; lines: string[] } => {
    const words = value.split(" ");
    const splits = words
        .slice(1)
        .map((_, index) => [
            words.slice(0, index + 1).join(" "),
            words.slice(index + 1).join(" "),
        ]);
    const widest = (lines: string[]) =>
        Math.max(...lines.map((line) => measureText(context, line, size, weight)));

    const even = splits.reduce((best, split) => (widest(split) < widest(best) ? split : best));
    const evenSize = Math.min(size, Math.floor((size * maxWidth) / widest(even)));
    if (evenSize >= minSize) return { size: evenSize, lines: even };

    const longestFirstLine = splits
        .filter(([first]) => measureText(context, first, minSize, weight) <= maxWidth)
        .pop();
    const lines = (longestFirstLine ?? splits[0]).map(
        (line) => fitLine(context, line, { size: minSize, minSize, weight, maxWidth }).text
    );
    return { size: minSize, lines };
};

export const fillCircle = (
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    color: string
) => {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = color;
    context.fill();
};

export const withShadow = (
    context: CanvasRenderingContext2D,
    { color, blur, offsetY }: { color: string; blur: number; offsetY: number },
    draw: () => void
) => {
    context.save();
    context.shadowColor = color;
    context.shadowBlur = blur;
    context.shadowOffsetY = offsetY;
    draw();
    context.restore();
};

export const fillVerticalGradient = (
    context: CanvasRenderingContext2D,
    { x, y, width, height }: Rect,
    stops: [offset: number, color: string][]
) => {
    const gradient = context.createLinearGradient(0, y, 0, y + height);
    stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
    context.fillStyle = gradient;
    context.fillRect(x, y, width, height);
};
