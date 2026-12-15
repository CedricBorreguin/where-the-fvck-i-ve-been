import type React from "react";
import useI18n from "../../i18n/useI18n";
import { SUPPORTED_LANGS } from "../../i18n/langs";

const LanguageSwitch: React.FC = () => {
    const { selectedLang, setSelectedLang, translate } = useI18n();

    return (
        <div className="segmented segmented--small" role="group" aria-label={translate("language")}>
            {SUPPORTED_LANGS.map((lang) => (
                <button
                    key={lang}
                    type="button"
                    lang={lang}
                    aria-pressed={selectedLang === lang}
                    onClick={() => setSelectedLang(lang)}
                >
                    {lang.toUpperCase()}
                </button>
            ))}
        </div>
    );
};

export default LanguageSwitch;
