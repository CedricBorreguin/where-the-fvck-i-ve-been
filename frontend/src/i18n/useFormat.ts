import { useMemo } from "react";
import useI18n from "./useI18n";
import type { SupportedLang } from "./langs";

// Numbers follow the device's locale whatever the app's language. Dates carry words, so they take the locale only
// when it speaks that language.
const getDateLocale = (lang: SupportedLang) =>
    navigator.language.toLowerCase().split("-")[0] === lang ? navigator.language : lang;

const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1);

const useFormat = () => {
    const { selectedLang, translate } = useI18n();

    return useMemo(() => {
        const dateLocale = getDateLocale(selectedLang);
        const number = new Intl.NumberFormat(navigator.language, { maximumFractionDigits: 0 });
        const date = new Intl.DateTimeFormat(dateLocale, { day: "numeric", month: "short" });
        const monthAndYear = new Intl.DateTimeFormat(dateLocale, {
            month: "long",
            year: "numeric",
        });
        const list = new Intl.ListFormat(selectedLang, { type: "conjunction" });

        return {
            number: (value: number) => number.format(value),
            days: (count: number) =>
                translate(count === 1 ? "days_one" : "days_other", { count: number.format(count) }),
            kilometers: (km: number) => translate("kilometers", { count: number.format(km) }),
            // Spanish ranges read "21 de ene – 3 de mar"; single dates read "21 ene".
            dateRange: (startMs: number, endMs: number) =>
                date.formatRange(startMs, endMs).replaceAll(" de ", " "),
            list: (items: string[]) => list.format(items),
            period: (year: number, month: number | null) =>
                month === null
                    ? String(year)
                    : capitalize(monthAndYear.format(new Date(year, month, 1))),
        };
    }, [selectedLang, translate]);
};

export default useFormat;
