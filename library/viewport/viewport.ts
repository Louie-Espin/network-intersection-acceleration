import { Vector2, type Vector2Like } from "three";

import type Bounds from "@/library/bvh/bounds";
import  { Edge } from "@/library/network/edge";
import  { NetworkEdgeIndex } from "@/library/network/edge-index";

export function intersectsCircumference(bounds: Bounds, { x, y }: Vector2Like, radiusSquared: number): boolean {
    const { Min: min, Max: max } = bounds;
    const nearX = Math.max(min.x - x, 0, x - max.x);
    const nearY = Math.max(min.y - y, 0, y - max.y);
    if (nearX * nearX + nearY * nearY > radiusSquared)
        return false;

    const farX = Math.max(Math.abs(min.x - x), Math.abs(max.x - x));
    const farY = Math.max(Math.abs(min.y - y), Math.abs(max.y - y));
    return farX * farX + farY * farY >= radiusSquared;
}

/** Intersection nearest the outside endpoint of a visible-to-hidden segment. */
export function circleExitPoint(visible: Vector2, outside: Vector2, center: Vector2Like, radiusSquared: number): Vector2 {
    const direction = new Vector2().subVectors(outside, visible);
    const offset = new Vector2().subVectors(visible, center);
    const a = direction.lengthSq();
    const halfB = offset.dot(direction);
    const c = offset.lengthSq() - radiusSquared;
    const root = Math.sqrt(halfB * halfB - a * c);
    // Take the exit root even if the visible endpoint lies on the boundary.
    // Use the equivalent formula for positive halfB to avoid cancellation.
    const t = halfB > 0 ? -c / (root + halfB) : (root - halfB) / a;
    return offset.copy(visible).addScaledVector(direction, Math.min(t, 1));
}

class HitInfo {
    constructor(
        public hit: boolean = false,
        public angle: number = 0,
        public hitPoint: Vector2 = new Vector2(0, 0),
        public normal: Vector2 = new Vector2(0, 0),
    ) { }
}

abstract class Viewport {

    private epsilon: number = 0.001
    private maxSteps: number = 100

    protected constructor(public center: Vector2 = new Vector2(0, 0)) { }

    abstract SDF(point: Vector2Like): number;
    abstract findIntersections(index: NetworkEdgeIndex): Edge[];

    /**
     * @summary Uses viewport's SDF to determine whether a given edge intersects the viewport
     * @param edge - link between two nodes of a 2D node-edge network
     *
     * An intersecting edge is defined by two ends:
     * - t1: outside the bounds of the shape
     * - t2: within the bounds of the shape
     *
     * SDFs naturally capture this information:
     * - any point within the bounds is negative
     * - any point outside is positive distance
     *
     * A match requires one strictly negative distance and one strictly positive distance.
     */
    intersects(edge: Edge): boolean {
        const { origin, end } = edge;
        const t1 = this.SDF(origin);
        const t2 = this.SDF(end);
        return (t1 > 0 && t2 < 0) || (t1 < 0 && t2 > 0);
    }

    /**
     * Treat the given edge as a ray and march along its length using sphere-tracing.
     * Returns its closest distance to the viewport surface, or `null` if it exceeds its `maxSteps` budget
     * @param edge - the edge treated as a ray.
     */
    march(edge: Edge): Vector2Like | null {
        const { epsilon, maxSteps } = this;

        let totalDist = 0;
        for (let i = 0; i < maxSteps; i++) {
            const currPos = edge.at(totalDist);
            const step = Math.abs(this.SDF(currPos));
            totalDist += step;

            if (step <= epsilon) return currPos;
            if ((totalDist * totalDist) > edge.lengthSqr) return null;
        }

        return null;
    }

    dot(a: Vector2Like, b: Vector2Like): number { return (a.x * b.x) + (a.y * b.y) }
    len(a: Vector2Like): number { return Math.hypot(a.x, a.y) }
}

class CircleViewport extends Viewport {

    constructor(
        public radius: number,
        public center: Vector2 = new Vector2(0, 0),
    ) { super(center) }

    /**
     * Return the signed distance to this viewport's boundary. Negative values indicate the point is inside.
     * @param point - an [x,y] coordinate. Offset by the viewport's `center` to account for moving viewport position.
     */
    SDF(point: Vector2Like): number {
        const { center, radius } = this;
        const x = point.x - center.x;
        const y = point.y - center.y;
        return Math.sqrt(x * x + y * y) - radius;
    }

    /** Find edges with one node strictly inside and one strictly outside using the point BVH. */
    findIntersections(index: NetworkEdgeIndex): Edge[] {
        const matches: Edge[] = [];
        index.forEachCandidate(this.center, this.radius, edge => this.intersects(edge) && matches.push(edge));
        return matches;
    }
}

class BoxViewport extends Viewport {

    constructor(
        public size: Vector2Like,
        public center: Vector2 = new Vector2(0, 0),
    ) { super(center) }

    SDF(point: Vector2Like): number {
        const { center, size } = this;
        const dx = Math.abs(point.x - center.x) - (size.x * 0.5); // size converted to half-extents
        const dy = Math.abs(point.y - center.y) - (size.y * 0.5); // size converted to half-extents
        return Math.hypot(Math.max(dx, dy, 0.0)) + Math.min(Math.max(dx,dy), 0.0);
    }

    findIntersections(index: NetworkEdgeIndex): Edge[] {
        throw new Error("not implemented");
    }
}

export { Viewport, CircleViewport, BoxViewport };
