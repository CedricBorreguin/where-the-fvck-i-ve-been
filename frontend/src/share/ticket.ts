import { drawBarcode } from "./barcode";
import {
    COLORS,
    drawText,
    fillCircle,
    fitLine,
    fitTwoLines,
    loadImage,
    measureText,
    STORY_WIDTH,
    withShadow,
} from "./canvas";
import type { Stat, Story, TopCity } from "./story";

type Context = CanvasRenderingContext2D;

export const TICKET_LEFT = 80;
export const TICKET_RIGHT = STORY_WIDTH - TICKET_LEFT;
export const LEFT = TICKET_LEFT + 52;
export const RIGHT = TICKET_RIGHT - 52;
export const WIDTH = RIGHT - LEFT;
export const HEADER_HEIGHT = 144;

const CORNER = 48;
const NOTCH = 34;
const SHADOW = { color: "rgb(6 47 49 / 50%)", blur: 64, offsetY: 24 };
// An easter egg for whoever scans it.
const BARCODE_DIGITS = "11102024";
const BARCODE_UNIT = 9;
const PLANE =
    "M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z";

const ROUTE_NAME_WIDTH = WIDTH / 2 - 78;
const ROUTE_NAME = { size: 76, minSize: 34, weight: 700, maxWidth: ROUTE_NAME_WIDTH } as const;
const ROUTE_NAME_LINE = { ...ROUTE_NAME, size: 46 } as const;
const MIN_ONE_LINE_SIZE = 40;

const ticketPath = (top: number, bottom: number, cutY: number) => {
    const path = new Path2D();
    path.moveTo(TICKET_LEFT + CORNER, top);
    path.arcTo(TICKET_RIGHT, top, TICKET_RIGHT, cutY, CORNER);
    path.arc(TICKET_RIGHT, cutY, NOTCH, -Math.PI / 2, Math.PI / 2, true);
    path.arcTo(TICKET_RIGHT, bottom, TICKET_LEFT, bottom, CORNER);
    path.arcTo(TICKET_LEFT, bottom, TICKET_LEFT, cutY, CORNER);
    path.arc(TICKET_LEFT, cutY, NOTCH, Math.PI / 2, -Math.PI / 2, true);
    path.arcTo(TICKET_LEFT, top, TICKET_RIGHT, top, CORNER);
    path.closePath();
    return path;
};

const drawCutLine = (context: Context, cutY: number) => {
    context.save();
    context.strokeStyle = COLORS.mintLine;
    context.lineWidth = 5;
    context.setLineDash([16, 14]);
    context.beginPath();
    context.moveTo(LEFT, cutY);
    context.lineTo(RIGHT, cutY);
    context.stroke();
    context.restore();
};

const drawHeader = async (context: Context, story: Story, top: number) => {
    const centerY = top + HEADER_HEIGHT / 2;
    fillCircle(context, LEFT + 38, centerY, 38, COLORS.white);
    const logo = await loadImage("/favicon.svg");
    if (logo) context.drawImage(logo, LEFT + 11, centerY - 27, 54, 54);

    const titleLeft = LEFT + 94;
    const titleWidth = measureText(context, story.title, 36, 700);
    drawText(context, story.title, titleLeft, centerY + 13, {
        size: 36,
        weight: 700,
        color: COLORS.white,
    });
    drawText(context, story.period, RIGHT, centerY + 3, {
        size: 62,
        weight: 700,
        color: COLORS.white,
        align: "right",
        baseline: "middle",
        maxWidth: RIGHT - titleLeft - titleWidth - 32,
    });
};

export const drawTicket = async (
    context: Context,
    story: Story,
    { top, bottom, cutY }: { top: number; bottom: number; cutY: number }
) => {
    const path = ticketPath(top, bottom, cutY);
    withShadow(context, SHADOW, () => {
        context.fillStyle = COLORS.white;
        context.fill(path);
    });
    context.save();
    context.clip(path);
    context.fillStyle = COLORS.ink;
    context.fillRect(TICKET_LEFT, top, TICKET_RIGHT - TICKET_LEFT, HEADER_HEIGHT);
    context.restore();
    drawCutLine(context, cutY);
    await drawHeader(context, story, top);
};

const drawPlane = (context: Context, centerY: number) => {
    const centerX = STORY_WIDTH / 2;
    context.save();
    context.strokeStyle = COLORS.mintLine;
    context.lineWidth = 4;
    context.lineCap = "round";
    context.setLineDash([2, 12]);
    for (const side of [-1, 1]) {
        context.beginPath();
        context.moveTo(centerX + side * 36, centerY);
        context.lineTo(centerX + side * 60, centerY);
        context.stroke();
    }
    context.translate(centerX, centerY);
    context.rotate(Math.PI / 2);
    context.scale(2.2, 2.2);
    context.translate(-12, -12);
    context.fillStyle = COLORS.ink;
    context.fill(new Path2D(PLANE));
    context.restore();
};

const drawRouteName = (
    context: Context,
    name: string,
    x: number,
    baseline: number,
    align: "left" | "right"
) => {
    const style = { weight: 700, color: COLORS.teal, align } as const;
    const line = fitLine(context, name, ROUTE_NAME);
    const isWhole = line.text === name && line.size >= MIN_ONE_LINE_SIZE;
    if (isWhole || !name.includes(" ")) {
        drawText(context, line.text, x, baseline, { size: line.size, ...style });
        return;
    }
    const { size, lines } = fitTwoLines(context, name, ROUTE_NAME_LINE);
    lines.forEach((text, index) =>
        drawText(context, text, x, baseline - 26 + index * size * 1.12, { size, ...style })
    );
};

export const drawRoute = (context: Context, home: Stat, farthest: Stat, top: number) => {
    const labelY = top + 62;
    const nameY = labelY + 80;
    const label = { size: 30, color: COLORS.inkSoft };
    drawText(context, home.label, LEFT, labelY, label);
    drawText(context, farthest.label, RIGHT, labelY, { ...label, align: "right" });
    drawRouteName(context, home.value, LEFT, nameY, "left");
    drawRouteName(context, farthest.value, RIGHT, nameY, "right");
    drawPlane(context, nameY - 26);
    drawText(context, farthest.detail ?? "", STORY_WIDTH / 2, nameY + 32, {
        size: 28,
        color: COLORS.inkSoft,
        align: "center",
    });
};

type StatStyle = { labelSize: number; valueSize: number; valueOffset: number };

export const drawStat = (
    context: Context,
    stat: Stat,
    x: number,
    labelY: number,
    { labelSize, valueSize, valueOffset }: StatStyle,
    maxWidth = WIDTH
) => {
    drawText(context, stat.label, x, labelY, { size: labelSize, color: COLORS.inkSoft });
    drawText(context, stat.value, x, labelY + valueOffset, {
        size: valueSize,
        weight: 700,
        color: COLORS.ink,
        maxWidth,
    });
};

export const drawCounts = (context: Context, stats: Stat[], labelY: number, style: StatStyle) => {
    const width = WIDTH / stats.length;
    const sharedSize = Math.min(
        ...stats.map(
            (stat) =>
                fitLine(context, stat.value, {
                    size: style.valueSize,
                    minSize: 30,
                    weight: 700,
                    maxWidth: width - 38,
                }).size
        )
    );
    stats.forEach((stat, index) =>
        drawStat(context, stat, LEFT + index * width, labelY, { ...style, valueSize: sharedSize })
    );
};

type CityListStyle = {
    left: number;
    top: number;
    rowHeight: number;
    flagSize: number;
    flagGap: number;
    nameSize: number;
    minNameSize: number;
    detailSize: number;
    detailWidth: number;
};

export const drawTopCities = async (
    context: Context,
    cities: TopCity[],
    {
        left,
        top,
        rowHeight,
        flagSize,
        flagGap,
        nameSize,
        minNameSize,
        detailSize,
        detailWidth,
    }: CityListStyle
) => {
    const flags = await Promise.all(cities.map((city) => loadImage(city.flagUrl)));
    const nameLeft = left + flagSize + flagGap;
    cities.forEach((city, index) => {
        const centerY = top + index * rowHeight + rowHeight / 2;
        const baseline = centerY + Math.round(nameSize * 0.36);
        const flag = flags[index];
        if (flag) context.drawImage(flag, left, centerY - flagSize / 2, flagSize, flagSize);
        const name = fitLine(context, city.label, {
            size: nameSize,
            minSize: minNameSize,
            weight: 500,
            maxWidth: RIGHT - nameLeft - detailWidth,
        });
        drawText(context, name.text, nameLeft, baseline, {
            size: name.size,
            weight: 500,
            color: COLORS.ink,
        });
        drawText(context, city.detail, RIGHT, baseline, {
            size: detailSize,
            color: COLORS.inkSoft,
            align: "right",
        });
    });
};

export const drawTicketBarcode = (context: Context, y: number, height: number) =>
    drawBarcode(
        context,
        BARCODE_DIGITS,
        { centerX: STORY_WIDTH / 2, y, unit: BARCODE_UNIT, height },
        COLORS.ink
    );
