import type React from "react";
import "./styles.scss";

export type IconName =
    | "arrow-left"
    | "car"
    | "check"
    | "close"
    | "file"
    | "frame"
    | "help"
    | "home"
    | "plane"
    | "settings"
    | "share"
    | "upload";

const Icon: React.FC<{ name: IconName }> = ({ name }) => (
    <span
        className="icon"
        aria-hidden="true"
        style={{ "--icon": `url(/icons/${name}.svg)` } as React.CSSProperties}
    />
);

export default Icon;
