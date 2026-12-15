export const MAX_FIT_ZOOM = 9;
export const MAP_PADDING = 60;
export const FLY_SECONDS = 0.8;
const MAP_BAR_HEIGHT = 56;
// Panel/styles.scss docks the panel beside the map from this width, this wide with its margin.
export const DOCKED_PANEL_QUERY = "(min-width: 760px)";
const DOCKED_PANEL_WIDTH = 424;
// About what the trip card covers at the bottom of the map.
const TRIP_CARD_HEIGHT = 210;

export type Insets = { left: number; top: number; right: number; bottom: number };

// The parts of the map hidden behind the panel, the top bar or the trip card.
export const mapInsets = (panelOpen: boolean, tripCardShown: boolean): Insets => {
    const panelIsDocked = panelOpen && window.matchMedia(DOCKED_PANEL_QUERY).matches;
    return {
        left: panelIsDocked ? DOCKED_PANEL_WIDTH : 0,
        top: panelIsDocked ? 0 : MAP_BAR_HEIGHT,
        right: 0,
        bottom: tripCardShown ? TRIP_CARD_HEIGHT : 0,
    };
};

export const prefersReducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
