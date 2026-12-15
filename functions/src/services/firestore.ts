import { Firestore } from "firebase-admin/firestore";
import { CITY_BUCKETS_COLLECTION } from "../config/constants";
import { Bucket, GeocodeResult } from "../types/city";
import { getBucketKey } from "../utils/geohash";

export async function fetchKnownAreas(
    db: Firestore,
    areas: string[],
    language: string
): Promise<Map<string, GeocodeResult[]>> {
    const bucketIds = [...new Set(areas.map((area) => getBucketKey(area, language).bucket))];
    const snapshots = await db.getAll(
        ...bucketIds.map((id) => db.doc(`${CITY_BUCKETS_COLLECTION}/${id}`))
    );
    const buckets = new Map(snapshots.map((snap) => [snap.id, snap.data() as Bucket | undefined]));

    const known = new Map<string, GeocodeResult[]>();
    for (const area of areas) {
        const { bucket, suffix } = getBucketKey(area, language);
        const results = buckets.get(bucket)?.entries?.[suffix];
        if (results) known.set(area, results);
    }
    return known;
}

export async function saveAreas(
    db: Firestore,
    resultsByArea: Map<string, GeocodeResult[]>,
    language: string
): Promise<void> {
    await Promise.all(
        [...resultsByArea].map(([area, results]) => {
            const { bucket, suffix } = getBucketKey(area, language);
            return db
                .doc(`${CITY_BUCKETS_COLLECTION}/${bucket}`)
                .set({ entries: { [suffix]: results } }, { merge: true });
        })
    );
}
