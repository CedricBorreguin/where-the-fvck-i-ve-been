import { useMemo } from "react";
import useI18n from "./useI18n";

const useCountryName = (): ((countryCode: string) => string) => {
    const { selectedLang } = useI18n();

    return useMemo(() => {
        const names = new Intl.DisplayNames(selectedLang, { type: "region" });
        return (countryCode) => names.of(countryCode) ?? countryCode;
    }, [selectedLang]);
};

export default useCountryName;
