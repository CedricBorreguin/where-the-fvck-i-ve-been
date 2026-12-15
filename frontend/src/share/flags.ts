import { COLORS, drawText, fillCircle, loadImage, withShadow } from "./canvas";

const MAX_CIRCLES = 6;
const OVERLAP = 0.24;
const SHADOW = { color: "rgb(16 58 58 / 45%)", blur: 12, offsetY: 4 };

export const drawFlags = async (
    context: CanvasRenderingContext2D,
    flagUrls: string[],
    { right, centerY, size }: { right: number; centerY: number; size: number }
): Promise<number> => {
    const shownCount = flagUrls.length > MAX_CIRCLES ? MAX_CIRCLES - 1 : flagUrls.length;
    const hiddenCount = flagUrls.length - shownCount;
    const circleCount = Math.min(flagUrls.length, MAX_CIRCLES);
    const flags = await Promise.all(flagUrls.slice(0, shownCount).map(loadImage));

    const step = size * (1 - OVERLAP);
    const width = (circleCount - 1) * step + size;
    flags.forEach((flag, index) => {
        if (!flag) return;
        withShadow(context, SHADOW, () =>
            context.drawImage(flag, right - width + index * step, centerY - size / 2, size, size)
        );
    });

    if (hiddenCount > 0) {
        const centerX = right - size / 2;
        withShadow(context, SHADOW, () =>
            fillCircle(context, centerX, centerY, size / 2, COLORS.mint)
        );
        drawText(context, `+${hiddenCount}`, centerX, centerY + 1, {
            size: size * 0.42,
            weight: 700,
            color: COLORS.ink,
            align: "center",
            baseline: "middle",
            maxWidth: size * 0.8,
        });
    }
    return width;
};
