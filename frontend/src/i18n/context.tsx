import React from "react";
import type { SupportedLang } from "./langs";
import type { TranslationKey } from "./dictionaries/en";

export type I18nContextType = {
    selectedLang: SupportedLang;
    setSelectedLang: (lang: SupportedLang) => void;
    translate: (key: TranslationKey, vars?: Record<string, string>) => string;
};

export const I18nContext = React.createContext<I18nContextType | null>(null);
