export const canShareFile = (file: File) => navigator.canShare?.({ files: [file] }) ?? false;

export const downloadFile = (file: File) => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(link.href);
};

export const shareFile = async (file: File) => {
    try {
        await navigator.share({ files: [file] });
    } catch (cause) {
        const closedByUser = cause instanceof DOMException && cause.name === "AbortError";
        if (!closedByUser) downloadFile(file);
    }
};
