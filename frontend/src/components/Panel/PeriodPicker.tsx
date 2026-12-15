import type React from "react";
import { useMemo } from "react";
import useI18n from "../../i18n/useI18n";
import { useCitiesContext, type PeriodMode } from "../../providers/Cities/Context";
import type { TranslationKey } from "../../i18n/dictionaries/en";

const MODES: { mode: PeriodMode; label: TranslationKey }[] = [
    { mode: "year", label: "select_year" },
    { mode: "month", label: "select_month" },
];

const PeriodPicker: React.FC = () => {
    const { selectedLang, translate } = useI18n();
    const { mode, setMode, years, year, setYear, monthsWithVisits, month, setMonth } =
        useCitiesContext();

    const monthNames = useMemo(() => {
        const format = new Intl.DateTimeFormat(selectedLang, { month: "short" });
        return Array.from({ length: 12 }, (_, index) => format.format(new Date(2024, index, 1)));
    }, [selectedLang]);

    return (
        <div className="period-picker">
            <div className="segmented" role="group" aria-label={translate("period_title")}>
                {MODES.map((option) => (
                    <button
                        key={option.mode}
                        type="button"
                        aria-pressed={mode === option.mode}
                        onClick={() => setMode(option.mode)}
                    >
                        {translate(option.label)}
                    </button>
                ))}
            </div>

            <div className="choices" role="group" aria-label={translate("select_year")}>
                {years.map((option) => (
                    <button
                        key={option}
                        type="button"
                        className="choice"
                        aria-pressed={year === option}
                        onClick={() => setYear(option)}
                    >
                        {option}
                    </button>
                ))}
            </div>

            {mode === "month" && (
                <div
                    className="choices choices--months"
                    role="group"
                    aria-label={translate("select_month")}
                >
                    {monthNames.map((name, index) => (
                        <button
                            key={name}
                            type="button"
                            className="choice"
                            aria-pressed={month === index}
                            disabled={!monthsWithVisits.has(index)}
                            onClick={() => setMonth(index)}
                        >
                            {name}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default PeriodPicker;
