import { Vector2, type Vector2Like } from "three";

import type { BVH } from "@/library/bvh/BVH";
import type Bounds from "@/library/bvh/bounds";
import type { Edge } from "@/library/network/edge";
import type { NetworkEdge, NetworkNode } from "@/library/network/helpers";

// Each network reuses its marks across queries and BVH rebuilds.
const edgeVisits = new WeakMap<readonly NetworkEdge[], { marks: Uint32Array; stamp: number }>();

function nearestDistanceSquared(bounds: Bounds, { x, y }: Vector2Like): number {
    const { Min: min, Max: max } = bounds;
    const nearX = Math.max(min.x - x, 0, x - max.x);
    const nearY = Math.max(min.y - y, 0, y - max.y);
    return nearX * nearX + nearY * nearY;
}

function farthestDistanceSquared(bounds: Bounds, { x, y }: Vector2Like): number {
    const { Min: min, Max: max } = bounds;
    const farX = Math.max(Math.abs(min.x - x), Math.abs(max.x - x));
    const farY = Math.max(Math.abs(min.y - y), Math.abs(max.y - y));
    return farX * farX + farY * farY;
}

abstract class Viewport {

    protected constructor(
        public center: Vector2 = new Vector2(0, 0),
        public epsilon: number = 0.001,
        public maxSteps: number = 100
    ) { }

    abstract SDF(point: Vector2Like): number;
    abstract findIntersections(bvh: BVH<NetworkNode>, edges: readonly NetworkEdge[]): Vector2Like[];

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
     *
     * @summary Sphere-trace along the edge and return a boundary sample within epsilon, or null on a miss.
     * @param edge - the edge treated as a ray.
     */
    march(edge: Edge): Vector2Like | null {
        const { epsilon, maxSteps } = this;
        const currPos = new Vector2();

        let totalDist = 0;
        for (let i = 0; i < maxSteps; i++) {
            edge.at(totalDist, currPos);
            const step = Math.abs(this.SDF(currPos));
            if (step <= epsilon) return currPos;

            totalDist += step;
            if ((totalDist * totalDist) > edge.lengthSqr) return null;
        }

        return null;
    }
}

class CircleViewport extends Viewport {

    constructor(
        public radius: number,
        public center: Vector2 = new Vector2(0, 0),
        public epsilon: number = 0.001,
        public maxSteps: number = 100
    ) { super(center, epsilon, maxSteps) }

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

    /** Find boundary points for edges with one endpoint inside and one outside. FIXME WIP. */
    findIntersections(bvh: BVH<NetworkNode>, edges: readonly NetworkEdge[]): Vector2Like[] {
        const { center, radius } = this;

        /* guard clause - no points or an invalid radius */
        if (!bvh.primitives.length || radius <= 0)
            return [];

        /* skip intersection tests if the entire network bounds fits inside the viewport */
        if (Math.sqrt(farthestDistanceSquared(bvh.Compact[0].bounds, center)) <= radius)
            return [];

        /* setup edge deduplication using a cache of edge indices */
        let visits = edgeVisits.get(edges);
        if (!visits) {
            visits = { marks: new Uint32Array(edges.length), stamp: 0 };
            edgeVisits.set(edges, visits);
        }
        const { marks } = visits;
        let stamp = (visits.stamp + 1) >>> 0;
        if (stamp === 0) {
            marks.fill(0);
            stamp = 1;
        }
        visits.stamp = stamp;

        /* traverse only BVH branches whose bounds touch the viewport */
        const points: Vector2Like[] = [];
        const radiusSquared = radius * radius;
        bvh.forEachCandidate(
            bounds => nearestDistanceSquared(bounds, center) <= radiusSquared,
            node => {
                /* for every edge of the node: 1. mark it, 2. SDF check for intersection and, if true, 3. ray-march it */
                for (const edge of node.incidentEdges) {
                    const id = edge.id;
                    if (marks[id] === stamp) continue;
                    marks[id] = stamp;
                    if (!this.intersects(edge)) continue;

                    const point = this.march(edge);
                    if (point) points.push(point);
                }
            }
        );
        return points;
    }
}

class BoxViewport extends Viewport {

    constructor(
        public size: Vector2Like,
        public center: Vector2 = new Vector2(0, 0),
        public epsilon: number = 0.001,
        public maxSteps: number = 100
    ) { super(center, epsilon, maxSteps) }

    SDF(point: Vector2Like): number {
        const { center, size } = this;
        const dx = Math.abs(point.x - center.x) - (size.x * 0.5); // size converted to half-extents
        const dy = Math.abs(point.y - center.y) - (size.y * 0.5); // size converted to half-extents
        return Math.hypot(Math.max(dx, dy, 0.0)) + Math.min(Math.max(dx,dy), 0.0);
    }

    findIntersections(): Vector2Like[] {
        throw new Error("not implemented");
    }
}

export { Viewport, CircleViewport, BoxViewport };
