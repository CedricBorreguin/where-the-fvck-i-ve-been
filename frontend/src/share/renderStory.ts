import { createStoryCanvas } from "./canvas";
import { drawCombined } from "./drawCombined";
import { drawMapOnly } from "./drawMapOnly";
import { drawSummary } from "./drawSummary";
import type { Story } from "./story";

const DRAWERS = { summary: drawSummary, map: drawMapOnly, combined: drawCombined };

export type StoryKind = keyof typeof DRAWERS;

export const renderStory = async (kind: StoryKind, story: Story): Promise<File> => {
    const { canvas, context } = await createStoryCanvas(JSON.stringify(story));
    await DRAWERS[kind](context, story);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("The image could not be created");
    return new File([blob], `${story.period}.png`, { type: "image/png" });
};
