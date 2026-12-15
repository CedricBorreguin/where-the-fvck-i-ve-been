import React, { useState } from "react";
import useI18n from "../../i18n/useI18n";
import { APP_VERSION } from "../../config";
import type { TranslationKey } from "../../i18n/dictionaries/en";
import Icon from "../Icon";

type Device = "android" | "ios";

const STEPS: Record<Device, TranslationKey[]> = {
    android: [
        "android_steps_1",
        "android_steps_2",
        "android_steps_3",
        "android_steps_4",
        "android_steps_5",
        "android_steps_6",
    ],
    ios: [
        "ios_steps_1",
        "ios_steps_2",
        "ios_steps_3",
        "ios_steps_4",
        "ios_steps_5",
        "ios_steps_6",
    ],
};

const DEVICES = Object.keys(STEPS) as Device[];

const LINKS = [
    { name: "Instagram", icon: "instagram", href: "https://www.instagram.com/cedric_b.tv/" },
    { name: "LinkedIn", icon: "linkedin", href: "https://www.linkedin.com/in/cedric-borreguin/" },
    { name: "Email", icon: "mail", href: "mailto:cborreguin@gmail.com" },
    { name: "TikTok", icon: "tiktok", href: "https://www.tiktok.com/@cedricb_" },
];

const Help: React.FC<{ onBack: () => void }> = ({ onBack }) => {
    const { translate } = useI18n();
    const [device, setDevice] = useState<Device>("android");

    return (
        <div className="panel-body">
            <button type="button" className="text-button" onClick={onBack}>
                <Icon name="arrow-left" />
                {translate("back")}
            </button>

            <section className="help-steps">
                <h2>{translate("how_to_get_file")}</h2>
                <div className="segmented" role="group">
                    {DEVICES.map((option) => (
                        <button
                            key={option}
                            type="button"
                            aria-pressed={device === option}
                            onClick={() => setDevice(option)}
                        >
                            {translate(option)}
                        </button>
                    ))}
                </div>
                <ol>
                    {STEPS[device].map((step) => (
                        <li key={step}>{translate(step)}</li>
                    ))}
                </ol>
            </section>

            <section className="tip">
                <h3>{translate("json_title_def")}</h3>
                <p>{translate("json_description")}</p>
                <p>{translate("json_description_2")}</p>
            </section>

            <section className="about">
                <p>
                    {translate("developed_by")}{" "}
                    <a href="https://cedricborreguin.com" target="_blank" rel="noreferrer">
                        Cedric Borreguín
                    </a>
                </p>
                <ul className="about-links">
                    {LINKS.map((link) => (
                        <li key={link.name}>
                            <a href={link.href} target="_blank" rel="noreferrer">
                                <img src={`/social/social-icons-${link.icon}.svg`} alt={link.name} />
                            </a>
                        </li>
                    ))}
                </ul>
                <p className="about-meta">
                    {translate("version", { version: APP_VERSION })}
                    <span>
                        {translate("source_code_available_on")}{" "}
                        <a
                            href="https://github.com/CedricBorreguin/where-the-fvck-i-ve-been"
                            target="_blank"
                            rel="noreferrer"
                        >
                            GitHub
                        </a>
                    </span>
                </p>
            </section>
        </div>
    );
};

export default Help;
