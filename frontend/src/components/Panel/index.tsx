import React, { useState } from "react";
import useI18n from "../../i18n/useI18n";
import Icon from "../Icon";
import LanguageSwitch from "./LanguageSwitch";
import Setup from "./Setup";
import Help from "./Help";
import "./styles.scss";

const Panel: React.FC<{ open: boolean; onClose: () => void; onShare: () => void }> = ({
    open,
    onClose,
    onShare,
}) => {
    const { translate } = useI18n();
    const [page, setPage] = useState<"setup" | "help">("setup");

    return (
        <aside className={`panel ${open ? "is-open" : ""}`} inert={!open}>
            <header className="panel-head">
                <img src="/favicon.svg" alt="" />
                <h1>{translate("app_title")}</h1>
                <LanguageSwitch />
                <button
                    type="button"
                    className="round-button round-button--soft"
                    aria-label={translate("close")}
                    onClick={onClose}
                >
                    <Icon name="close" />
                </button>
            </header>
            {page === "setup" ? (
                <Setup
                    onShowMap={onClose}
                    onShare={onShare}
                    onShowHelp={() => setPage("help")}
                />
            ) : (
                <Help onBack={() => setPage("setup")} />
            )}
        </aside>
    );
};

export default Panel;
