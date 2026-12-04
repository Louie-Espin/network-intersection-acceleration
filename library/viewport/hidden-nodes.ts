import type { Vector2, Vector2Like } from "three";
import type { BVH } from "../bvh/BVH";
import type { Edge } from "../network/edge";
import { circleExitPoint, intersectsCircumference } from "./viewport";

type QueryStrategy = "bvh" | "brute-force";

function visitHiddenEdges(
    bvh: BVH<Edge>, center: Vector2Like, radius: number, strategy: QueryStrategy,
    visit: (edge: Edge, sourceVisible: boolean) => void,
): void {
    if (radius < 0 || !Number.isFinite(radius) || !Number.isFinite(center.x) || !Number.isFinite(center.y))
        return;

    const radiusSquared = radius * radius;
    const visitCandidate = (edge: Edge) => {
        // Boundary endpoints count as visible.
        const sourceVisible = edge.origin.distanceToSquared(center) <= radiusSquared;
        const targetVisible = edge.end.distanceToSquared(center) <= radiusSquared;
        if (sourceVisible !== targetVisible)
            visit(edge, sourceVisible);
    };

    if (strategy === "brute-force") {
        for (const edge of bvh.primitives) visitCandidate(edge);
    } else {
        bvh.forEachCandidate(bounds => intersectsCircumference(bounds, center, radiusSquared), visitCandidate);
    }
}

/** Return the outside endpoints of edges with exactly one visible endpoint. */
export function hiddenNodeIds(bvh: BVH<Edge>, center: Vector2Like, radius: number, strategy: QueryStrategy = "bvh"): Set<string> {
    const hidden = new Set<string>();
    visitHiddenEdges(bvh, center, radius, strategy, (edge, sourceVisible) => {
        hidden.add(sourceVisible ? edge.target : edge.source);
    });
    return hidden;
}

/** Return one circumference position per hidden node, using its nearest crossing. */
export function hiddenNodeIntersections(bvh: BVH<Edge>, center: Vector2Like, radius: number): Map<string, Vector2> {
    const intersections = new Map<string, Vector2>();
    const radiusSquared = radius * radius;
    visitHiddenEdges(bvh, center, radius, "bvh", (edge, sourceVisible) => {
        const id = sourceVisible ? edge.target : edge.source;
        const visible = sourceVisible ? edge.origin : edge.end;
        const outside = sourceVisible ? edge.end : edge.origin;
        const point = circleExitPoint(visible, outside, center, radiusSquared);
        const previous = intersections.get(id);
        if (previous) {
            const distance = outside.distanceToSquared(point);
            const previousDistance = outside.distanceToSquared(previous);
            if (distance > previousDistance || (distance === previousDistance &&
                (point.x > previous.x || (point.x === previous.x && point.y >= previous.y))))
                return;
        }
        intersections.set(id, point);
    });
    return intersections;
}
