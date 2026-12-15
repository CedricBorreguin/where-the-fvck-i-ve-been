import type React from "react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useMap } from "react-leaflet";
import L from "leaflet";
import useI18n from "../../i18n/useI18n";
import Icon from "../Icon";

const createContainer = () => {
    const container = L.DomUtil.create("div", "leaflet-control frame-control");
    L.DomEvent.disableClickPropagation(container);
    return container;
};

const FrameControl: React.FC<{ onFrame: () => void }> = ({ onFrame }) => {
    const map = useMap();
    const { translate } = useI18n();
    const [container] = useState(createContainer);

    useEffect(() => {
        const control = new L.Control({ position: "bottomright" });
        control.onAdd = () => container;
        control.addTo(map);
        return () => {
            control.remove();
        };
    }, [map, container]);

    return createPortal(
        <button
            type="button"
            className="round-button"
            title={translate("center_map")}
            aria-label={translate("center_map")}
            onClick={onFrame}
        >
            <Icon name="frame" />
        </button>,
        container
    );
};

export default FrameControl;
