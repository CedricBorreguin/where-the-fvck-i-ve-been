import ES from "./dictionaries/es";
import EN, { type TranslationKey } from "./dictionaries/en";
import type { SupportedLang } from "./langs";

const VARIABLE = /%([A-Za-z0-9-_]+)%/g;

const dictionaries: Record<SupportedLang, Record<TranslationKey, string>> = {
    es: ES,
    en: EN,
};

export const getTranslation = (
    key: TranslationKey,
    vars: Record<string, string> = {},
    lang: SupportedLang
) => dictionaries[lang][key].replaceAll(VARIABLE, (_, name: string) => vars[name] ?? "");
