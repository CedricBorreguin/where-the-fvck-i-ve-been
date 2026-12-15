import React, { useRef, useState } from "react";
import useI18n from "../../i18n/useI18n";
import { useTimelineContext } from "../../providers/Timeline/Context";
import Icon from "../Icon";

const FilePicker: React.FC<{ onShowHelp: () => void }> = ({ onShowHelp }) => {
    const { translate } = useI18n();
    const { fileName, loadFile } = useTimelineContext();
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const openFileDialog = () => fileInputRef.current?.click();

    const onDragOver = (event: React.DragEvent) => {
        event.preventDefault();
        setIsDragging(true);
    };

    const onDragLeave = (event: React.DragEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setIsDragging(false);
        }
    };

    const onDrop = (event: React.DragEvent) => {
        event.preventDefault();
        setIsDragging(false);
        const droppedFile = event.dataTransfer.files[0];
        if (droppedFile) loadFile(droppedFile);
    };

    const onFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = event.target.files?.[0];
        if (selectedFile) loadFile(selectedFile);
        event.target.value = "";
    };

    return (
        <div
            className={`file-picker ${isDragging ? "is-dragging" : ""}`}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
        >
            {fileName ? (
                <div className="file-loaded">
                    <Icon name="file" />
                    <span className="file-name">{fileName}</span>
                    <button type="button" className="button button--quiet" onClick={openFileDialog}>
                        {translate("change_file")}
                    </button>
                </div>
            ) : (
                <div className="file-drop">
                    <Icon name="upload" />
                    <p>{translate("drop_file")}</p>
                    <button type="button" className="button" onClick={openFileDialog}>
                        {translate("pick_file")}
                    </button>
                </div>
            )}
            <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={onFileSelect}
                hidden
            />
            <button type="button" className="text-button" onClick={onShowHelp}>
                <Icon name="help" />
                {translate("how_to_get_file")}
            </button>
        </div>
    );
};

export default FilePicker;
