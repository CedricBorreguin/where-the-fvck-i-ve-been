export class FileReadError extends Error {
    name = "FileReadError";
}

const SEGMENTS_KEY = "semanticSegments";

const QUOTE = 0x22;
const BACKSLASH = 0x5c;
const OPEN_OBJECT = 0x7b;
const CLOSE_OBJECT = 0x7d;
const OPEN_LIST = 0x5b;
const CLOSE_LIST = 0x5d;
const WHITESPACE = new Set([0x20, 0x09, 0x0a, 0x0d]);

const isRootStart = (code: number) =>
    code === OPEN_OBJECT || code === OPEN_LIST || WHITESPACE.has(code);

// Android writes { "semanticSegments": [...], "rawSignals": [...] } and iPhone the bare list of segments.
const createSegmentSplitter = (onSegment: (segment: unknown) => void) => {
    let carried = "";
    let depth = 0;
    let inString = false;
    let escaped = false;
    let listDepth: number | null = null;
    let segmentStart = -1;
    let keyStart = -1;
    let lastKey = "";
    let finished = false;

    const push = (chunk: string) => {
        const text = carried + chunk;
        for (let index = carried.length; index < text.length && !finished; index++) {
            const code = text.charCodeAt(index);
            if (inString) {
                if (escaped) {
                    escaped = false;
                } else if (code === BACKSLASH) {
                    escaped = true;
                } else if (code === QUOTE) {
                    inString = false;
                    if (keyStart >= 0) {
                        lastKey = text.slice(keyStart, index);
                        keyStart = -1;
                    }
                }
            } else if (depth === 0 && !isRootStart(code)) {
                throw new Error("The file is not a JSON object or list");
            } else if (code === QUOTE) {
                inString = true;
                if (depth === 1 && listDepth === null) keyStart = index + 1;
            } else if (code === OPEN_OBJECT || code === OPEN_LIST) {
                if (depth === 0 && code === OPEN_LIST) {
                    listDepth = 1;
                } else if (depth === listDepth && code === OPEN_OBJECT) {
                    segmentStart = index;
                } else if (
                    listDepth === null && depth === 1 && code === OPEN_LIST && lastKey === SEGMENTS_KEY
                ) {
                    listDepth = 2;
                }
                depth++;
            } else if (code === CLOSE_OBJECT || code === CLOSE_LIST) {
                depth--;
                if (depth === listDepth && segmentStart >= 0) {
                    onSegment(JSON.parse(text.slice(segmentStart, index + 1)));
                    segmentStart = -1;
                } else if (depth < (listDepth ?? 1)) {
                    finished = true;
                }
            }
        }

        const keepFrom = segmentStart >= 0 ? segmentStart : keyStart >= 0 ? keyStart : text.length;
        carried = text.slice(keepFrom);
        if (segmentStart >= 0) segmentStart -= keepFrom;
        if (keyStart >= 0) keyStart -= keepFrom;
    };

    const end = () => {
        if (!finished) throw new Error("The file is empty or cut short");
        if (listDepth === null) throw new Error(`The file has no ${SEGMENTS_KEY} list`);
    };

    return { push, end, isFinished: () => finished };
};

// Phones can fail to load a whole export into memory at once, so the file is read in pieces.
export const readSegments = async (file: Blob, onSegment: (segment: unknown) => void) => {
    const splitter = createSegmentSplitter(onSegment);
    const decoder = new TextDecoder();
    const reader = file.stream().getReader();
    const readChunk = () =>
        reader.read().catch((cause: unknown) => {
            throw new FileReadError("Could not read the file", { cause });
        });

    while (!splitter.isFinished()) {
        const { done, value } = await readChunk();
        if (done) break;
        splitter.push(decoder.decode(value, { stream: true }));
    }
    await reader.cancel();
    splitter.end();
};
