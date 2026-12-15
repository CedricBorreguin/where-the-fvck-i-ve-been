import { COLORS, drawText, SAFE_AREA } from "./canvas";
import { drawFlags } from "./flags";
import { MAP_ATTRIBUTION } from "./paintedMap";
import type { Story } from "./story";
import { drawTealMap } from "./tealMap";

const LEFT = SAFE_AREA.x;
const RIGHT = SAFE_AREA.x + SAFE_AREA.width;
const FOOTER_Y = 1762;
const MAP_FOCUS = { x: 120, y: 340, width: 840, height: 950 };
const FADES = [
    { clearY: 560, tealY: 120, veil: 0.35 },
    { clearY: 1180, tealY: 1540, veil: 0.4 },
];

export const drawMapOnly = async (context: CanvasRenderingContext2D, story: Story) => {
    await drawTealMap(context, story.cities, MAP_FOCUS, FADES);

    drawText(context, story.title, LEFT, SAFE_AREA.y + 40, {
        size: 42,
        weight: 700,
        color: COLORS.white,
    });
    drawText(context, story.period, LEFT - 6, 1568, {
        size: 200,
        weight: 700,
        color: COLORS.white,
        baseline: "middle",
        maxWidth: SAFE_AREA.width,
    });
    const flagsWidth = await drawFlags(context, story.flagUrls, {
        right: RIGHT,
        centerY: 1683,
        size: 70,
    });
    drawText(context, story.placeCount, LEFT, 1698, {
        size: 46,
        weight: 500,
        color: COLORS.mintBright,
        maxWidth: SAFE_AREA.width - flagsWidth - 32,
    });

    drawText(context, story.site, LEFT, FOOTER_Y, {
        size: 28,
        weight: 500,
        color: COLORS.mintLine,
    });
    drawText(context, MAP_ATTRIBUTION, RIGHT, FOOTER_Y, {
        size: 21,
        color: COLORS.mintLine,
        align: "right",
    });
};
