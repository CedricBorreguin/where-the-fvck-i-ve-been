import type React from "react";
import Icon from "../Icon";
import "./styles.scss";

const StopMark: React.FC<{ number?: number | null; home?: boolean }> = ({ number, home }) => {
    if (home) {
        return (
            <span className="stop-mark stop-mark--home">
                <Icon name="home" />
            </span>
        );
    }
    if (number) return <span className="stop-mark stop-mark--stay">{number}</span>;
    return <span className="stop-mark stop-mark--pass" />;
};

export default StopMark;
