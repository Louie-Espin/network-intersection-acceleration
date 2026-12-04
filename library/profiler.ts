
import type { Vector2Like } from "three";
import type { BVH } from "./bvh/BVH";
import type { Edge } from "./network/edge";
import { hiddenNodeIds } from "./viewport/hidden-nodes";

export type QueryTimingSample = {
    timestamp: number;
    bvhDurationMs: number;
    bruteForceDurationMs: number;
    hiddenNodeCount: number;
};

function measureQuery(query: () => Set<string>) {
    const start = performance.now();
    const hiddenNodeCount = query().size;
    let runs = 1;
    let elapsed = performance.now() - start;

    // Fast queries can finish between browser timer ticks. Batch only those queries.
    while (elapsed < 0.5 && runs < 64) {
        for (let repeat = 0; repeat < runs; repeat++) query();
        runs *= 2;
        elapsed = performance.now() - start;
    }

    return { durationMs: elapsed / runs, hiddenNodeCount };
}

/** Compare ID-only queries on one world-space circle. Durations are milliseconds per query. */
export function profileHiddenNodeQuery(bvh: BVH<Edge>, center: Vector2Like, radius: number): QueryTimingSample {
    const timestamp = performance.now();
    const accelerated = measureQuery(() => hiddenNodeIds(bvh, center, radius));
    const bruteForce = measureQuery(() => hiddenNodeIds(bvh, center, radius, "brute-force"));
    return {
        timestamp,
        bvhDurationMs: accelerated.durationMs,
        bruteForceDurationMs: bruteForce.durationMs,
        hiddenNodeCount: accelerated.hiddenNodeCount,
    };
}
