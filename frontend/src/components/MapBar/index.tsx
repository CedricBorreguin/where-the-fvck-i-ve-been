import type React from "react";
import useI18n from "../../i18n/useI18n";
import { useCitiesContext } from "../../providers/Cities/Context";
import Icon from "../Icon";
import "./styles.scss";

const MapBar: React.FC<{ visible: boolean; onOpenPanel: () => void; onShare: () => void }> = ({
    visible,
    onOpenPanel,
    onShare,
}) => {
    const { translate } = useI18n();
    const { visibleCities } = useCitiesContext();

    return (
        <div className={`map-bar ${visible ? "is-visible" : ""}`} inert={!visible}>
            <button
                type="button"
                className="round-button"
                aria-label={translate("options")}
                onClick={onOpenPanel}
            >
                <Icon name="settings" />
            </button>
            <p className="map-bar-brand">
                <img src="/favicon.svg" alt="" />
                {translate("app_title")}
            </p>
            {visibleCities.length > 0 && (
                <button
                    type="button"
                    className="round-button map-bar-share"
                    title={translate("share")}
                    aria-label={translate("share")}
                    onClick={onShare}
                >
                    <Icon name="share" />
                </button>
            )}
        </div>
    );
};

export default MapBar;
