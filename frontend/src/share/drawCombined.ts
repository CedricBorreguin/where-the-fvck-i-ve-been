import { COLORS, drawText, STORY_WIDTH } from "./canvas";
import { MAP_ATTRIBUTION } from "./paintedMap";
import type { Story } from "./story";
import { drawTealMap } from "./tealMap";
import {
    drawCounts,
    drawRoute,
    drawStat,
    drawTicket,
    drawTicketBarcode,
    drawTopCities,
    HEADER_HEIGHT,
    LEFT,
    TICKET_LEFT,
    TICKET_RIGHT,
} from "./ticket";

const BOTTOM = 1700;
const SCALE = 1.05;
const ROUTE_HEIGHT = 196;
const COUNTS_HEIGHT = 150;
const CITY_HEIGHT = 52;
const DISTANCE_ROWS = 1.4;
const STUB_HEIGHT = 240;
// Any less and scanners take the cut line as part of the barcode.
const EMPTY_STUB_HEIGHT = 224;
const CITIES_LEFT = LEFT + 318;

const MAP_TOP = 230;
const MAP_SIDE = 120;
const MAP_GAP = 64;

const drawStub = async (context: CanvasRenderingContext2D, story: Story, cutY: number) => {
    const labelY = cutY + 60;
    if (story.distance) {
        const style = { labelSize: 28, valueSize: 54, valueOffset: 62 };
        drawStat(context, story.distance, LEFT, labelY, style, 284);
    }
    if (story.topCities.length === 0) return;

    const left = story.distance ? CITIES_LEFT : LEFT;
    drawText(context, story.topCitiesTitle, left, labelY, { size: 28, color: COLORS.inkSoft });
    await drawTopCities(context, story.topCities, {
        left,
        top: labelY + 16,
        rowHeight: CITY_HEIGHT,
        flagSize: 40,
        flagGap: 14,
        nameSize: 33,
        minNameSize: 25,
        detailSize: 30,
        detailWidth: 128,
    });
};

export const drawCombined = async (context: CanvasRenderingContext2D, story: Story) => {
    const { home, farthest, distance, topCities } = story;
    const routeHeight = home && farthest ? ROUTE_HEIGHT : 0;
    const stubRows = Math.max(topCities.length, distance ? DISTANCE_ROWS : 0);
    const stubHeight = stubRows > 0 ? STUB_HEIGHT + stubRows * CITY_HEIGHT : EMPTY_STUB_HEIGHT;
    const cutY = BOTTOM - stubHeight;
    const top = cutY - HEADER_HEIGHT - routeHeight - COUNTS_HEIGHT;
    const visibleTop = BOTTOM - (BOTTOM - top) * SCALE;

    await drawTealMap(
        context,
        story.cities,
        {
            x: MAP_SIDE,
            y: MAP_TOP,
            width: STORY_WIDTH - MAP_SIDE * 2,
            height: visibleTop - MAP_GAP - MAP_TOP,
        },
        [{ clearY: visibleTop - 200, tealY: visibleTop + 460, veil: 0.15 }]
    );

    context.save();
    context.translate(STORY_WIDTH / 2, BOTTOM);
    context.scale(SCALE, SCALE);
    context.translate(-STORY_WIDTH / 2, -BOTTOM);
    await drawTicket(context, story, { top, bottom: BOTTOM, cutY });
    if (home && farthest) drawRoute(context, home, farthest, top + HEADER_HEIGHT - 8);
    drawCounts(context, story.counts, top + HEADER_HEIGHT + routeHeight + 48, {
        labelSize: 28,
        valueSize: 64,
        valueOffset: 66,
    });
    await drawStub(context, story, cutY);
    drawTicketBarcode(context, BOTTOM - 122, 88);
    context.restore();

    drawText(context, story.site, TICKET_LEFT - 10, BOTTOM + 52, {
        size: 28,
        weight: 500,
        color: COLORS.white,
    });
    drawText(context, MAP_ATTRIBUTION, TICKET_RIGHT + 10, BOTTOM + 50, {
        size: 21,
        color: COLORS.mintLine,
        align: "right",
    });
};
