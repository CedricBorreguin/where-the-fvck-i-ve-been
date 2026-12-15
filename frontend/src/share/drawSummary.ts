import {
    COLORS,
    drawText,
    fillVerticalGradient,
    SAFE_AREA,
    STORY_HEIGHT,
    STORY_WIDTH,
} from "./canvas";
import { drawFlags } from "./flags";
import type { Story } from "./story";
import {
    drawCounts,
    drawRoute,
    drawStat,
    drawTicket,
    drawTicketBarcode,
    drawTopCities,
    HEADER_HEIGHT,
    LEFT,
    RIGHT,
    WIDTH,
} from "./ticket";

const MAX_SCALE = 1.08;
const GAP = 26;
const ROUTE_HEIGHT = 224;
const COUNTS_HEIGHT = 162;
const DISTANCE_HEIGHT = 144;
const CITIES_TITLE_HEIGHT = 62;
const CITY_HEIGHT = 62;
const CITIES_BOTTOM = 24;
const BODY_BOTTOM = 34;
const STUB_HEIGHT = 344;
const STAT_STYLE = { labelSize: 30, valueSize: 74, valueOffset: 74 };

export const drawSummary = async (context: CanvasRenderingContext2D, story: Story) => {
    const { counts, distance, home, farthest, topCities } = story;
    const routeHeight = home && farthest ? ROUTE_HEIGHT + GAP : 0;
    const distanceHeight = distance ? DISTANCE_HEIGHT + GAP : 0;
    const citiesHeight =
        topCities.length > 0
            ? CITIES_TITLE_HEIGHT + topCities.length * CITY_HEIGHT + CITIES_BOTTOM
            : 0;
    const bodyHeight =
        routeHeight + COUNTS_HEIGHT + GAP + distanceHeight + citiesHeight + BODY_BOTTOM;
    const height = HEADER_HEIGHT + bodyHeight + STUB_HEIGHT;
    const top = SAFE_AREA.y + (SAFE_AREA.height - height) / 2;
    const cutY = top + HEADER_HEIGHT + bodyHeight;

    fillVerticalGradient(context, { x: 0, y: 0, width: STORY_WIDTH, height: STORY_HEIGHT }, [
        [0, COLORS.teal],
        [1, COLORS.tealDeep],
    ]);

    const scale = Math.min(MAX_SCALE, SAFE_AREA.height / height);
    const centerY = top + height / 2;
    context.save();
    context.translate(STORY_WIDTH / 2, centerY);
    context.scale(scale, scale);
    context.translate(-STORY_WIDTH / 2, -centerY);

    await drawTicket(context, story, { top, bottom: top + height, cutY });

    let y = top + HEADER_HEIGHT;
    if (home && farthest) {
        drawRoute(context, home, farthest, y);
        context.fillStyle = COLORS.mint;
        context.fillRect(LEFT, y + ROUTE_HEIGHT - 4, WIDTH, 4);
    }
    y += routeHeight;

    drawCounts(context, counts, y + 60, STAT_STYLE);
    y += COUNTS_HEIGHT + GAP;

    if (distance) drawStat(context, distance, LEFT, y + 46, STAT_STYLE);
    y += distanceHeight;

    if (topCities.length > 0) {
        drawText(context, story.topCitiesTitle, LEFT, y + 46, {
            size: 30,
            color: COLORS.inkSoft,
        });
        await drawTopCities(context, topCities, {
            left: LEFT,
            top: y + CITIES_TITLE_HEIGHT,
            rowHeight: CITY_HEIGHT,
            flagSize: 46,
            flagGap: 18,
            nameSize: 37,
            minNameSize: 32,
            detailSize: 34,
            detailWidth: 166,
        });
    }

    drawTicketBarcode(context, cutY + 60, 168);
    const footerY = cutY + 284;
    await drawFlags(context, story.flagUrls, { right: RIGHT, centerY: footerY, size: 60 });
    drawText(context, story.site, LEFT, footerY + 11, {
        size: 34,
        weight: 500,
        color: COLORS.ink,
    });
    context.restore();
};
