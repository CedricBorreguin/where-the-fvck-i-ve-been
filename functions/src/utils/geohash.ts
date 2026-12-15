import { AREA_LENGTH, PREFIX_LENGTH } from "../config/constants";

export function getArea(point: string): string {
    return point.slice(0, AREA_LENGTH);
}

export function getBucketKey(area: string, language: string): { bucket: string; suffix: string } {
    return {
        bucket: `${language}-${area.slice(0, PREFIX_LENGTH)}`,
        suffix: area.slice(PREFIX_LENGTH),
    };
}
