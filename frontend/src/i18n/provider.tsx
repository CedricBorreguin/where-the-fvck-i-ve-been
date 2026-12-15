import React, { useEffect, useState } from "react";
import { getTranslation } from "./translate";
import { I18nContext } from "./context";
import { SUPPORTED_LANGS, type SupportedLang } from "./langs";

const STORAGE_KEY = "lang-code";

const asSupportedLang = (tag: string | null | undefined): SupportedLang | null =>
    SUPPORTED_LANGS.find((lang) => lang === tag?.toLowerCase().split("-")[0]) ?? null;

const detectLang = (): SupportedLang => {
    const candidates = [localStorage.getItem(STORAGE_KEY), ...navigator.languages];
    for (const candidate of candidates) {
        const lang = asSupportedLang(candidate);
        if (lang) return lang;
    }
    return "en";
};

const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [selectedLang, setSelectedLang] = useState<SupportedLang>(detectLang);

    useEffect(() => {
        document.documentElement.lang = selectedLang;
        document.title = getTranslation("app_title", {}, selectedLang);
    }, [selectedLang]);

    return (
        <I18nContext.Provider
            value={{
                selectedLang,
                setSelectedLang: (lang) => {
                    localStorage.setItem(STORAGE_KEY, lang);
                    setSelectedLang(lang);
                },
                translate: (key, vars) => getTranslation(key, vars, selectedLang),
            }}
        >
            {children}
        </I18nContext.Provider>
    );
};

export default I18nProvider;
