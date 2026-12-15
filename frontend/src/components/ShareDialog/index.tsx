import type React from "react";
import { useEffect, useRef, useState } from "react";
import useI18n from "../../i18n/useI18n";
import type { TranslationKey } from "../../i18n/dictionaries/en";
import { renderStory, type StoryKind } from "../../share/renderStory";
import { canShareFile, downloadFile, shareFile } from "../../share/shareFile";
import Icon from "../Icon";
import useStory from "./useStory";
import "./styles.scss";

const KINDS: { kind: StoryKind; label: TranslationKey }[] = [
    { kind: "summary", label: "summary_title" },
    { kind: "map", label: "map" },
    { kind: "combined", label: "both" },
];

type StoryImage = { file: File; url: string };

const ShareDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const { translate } = useI18n();
    const story = useStory();
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [kind, setKind] = useState<StoryKind>("combined");
    const [image, setImage] = useState<StoryImage | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const dialog = dialogRef.current!;
        if (!dialog.open) dialog.showModal();
    }, []);

    useEffect(() => {
        if (failed) return;
        let isCurrent = true;
        let url: string | null = null;
        renderStory(kind, story)
            .then((file) => {
                if (!isCurrent) return;
                url = URL.createObjectURL(file);
                setImage({ file, url });
            })
            .catch((cause) => {
                console.error(cause);
                if (isCurrent) setFailed(true);
            });
        return () => {
            isCurrent = false;
            if (url) URL.revokeObjectURL(url);
        };
    }, [kind, story, failed]);

    const selectKind = (nextKind: StoryKind) => {
        if (nextKind === kind) return;
        setImage(null);
        setFailed(false);
        setKind(nextKind);
    };

    const closeFromBackdrop = (event: React.MouseEvent<HTMLDialogElement>) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
    };

    const canShare = image !== null && canShareFile(image.file);

    return (
        <dialog
            ref={dialogRef}
            className="share-dialog"
            aria-labelledby="share-title"
            onClose={onClose}
            onClick={closeFromBackdrop}
        >
            <div className="share-content">
                <header>
                    <h2 id="share-title">{translate("share")}</h2>
                    <button
                        type="button"
                        className="round-button round-button--soft"
                        aria-label={translate("close")}
                        onClick={() => dialogRef.current?.close()}
                    >
                        <Icon name="close" />
                    </button>
                </header>

                <div className="segmented" role="group" aria-label={translate("image")}>
                    {KINDS.map((option) => (
                        <button
                            key={option.kind}
                            type="button"
                            aria-pressed={kind === option.kind}
                            onClick={() => selectKind(option.kind)}
                        >
                            {translate(option.label)}
                        </button>
                    ))}
                </div>

                <div className="share-preview" aria-busy={!image && !failed}>
                    {image && <img src={image.url} alt={translate("preview")} />}
                    {!image && !failed && <span className="spinner" aria-hidden="true" />}
                    {failed && (
                        <p className="notice" role="alert">
                            {translate("image_error")}
                        </p>
                    )}
                </div>

                <footer>
                    {failed ? (
                        <button type="button" className="button" onClick={() => setFailed(false)}>
                            {translate("try_again")}
                        </button>
                    ) : (
                        <>
                            <button
                                type="button"
                                className={`button ${canShare ? "button--quiet" : ""}`}
                                disabled={!image}
                                onClick={() => downloadFile(image!.file)}
                            >
                                {translate("download")}
                            </button>
                            {canShare && (
                                <button
                                    type="button"
                                    className="button"
                                    onClick={() => shareFile(image.file)}
                                >
                                    {translate("share")}
                                </button>
                            )}
                        </>
                    )}
                </footer>
            </div>
        </dialog>
    );
};

export default ShareDialog;
