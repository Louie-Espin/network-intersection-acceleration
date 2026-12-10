
import type { Vector2Like } from "three";
import type { BVH } from "./bvh/BVH";
import type { NetworkEdge, NetworkNode } from "./network/helpers";
import type { CircleViewport } from "./viewport/viewport";

export type QueryTimingSample = {
    timestamp: number;
    bvhDurationMs: number;
    bruteForceDurationMs: number;
    intersectionCount: number;
};

function measureQuery(query: () => Vector2Like[]) {
    const start = performance.now();
    const points = query();
    let runs = 1;
    let elapsed = performance.now() - start;

    // Fast queries can finish between browser timer ticks. Batch only those queries.
    while (elapsed < 0.5 && runs < 64) {
        for (let repeat = 0; repeat < runs; repeat++) query();
        runs *= 2;
        elapsed = performance.now() - start;
    }

    return { durationMs: elapsed / runs, points };
}

/** Compare marched intersections on one world-space circle. Durations are milliseconds per query. */
export function profileIntersectionQuery(
    viewport: CircleViewport,
    bvh: BVH<NetworkNode>,
    edges: readonly NetworkEdge[],
): { points: Vector2Like[]; timing: QueryTimingSample } {
    const timestamp = performance.now();
    const accelerated = measureQuery(() => viewport.findIntersections(bvh, edges));
    const bruteForce = measureQuery(() => {
        const points: Vector2Like[] = [];
        for (const edge of edges) {
            if (!viewport.intersects(edge)) continue;
            const point = viewport.march(edge);
            if (point) points.push(point);
        }
        return points;
    });
    return {
        points: accelerated.points,
        timing: {
            timestamp,
            bvhDurationMs: accelerated.durationMs,
            bruteForceDurationMs: bruteForce.durationMs,
            intersectionCount: accelerated.points.length,
        },
    };
}
