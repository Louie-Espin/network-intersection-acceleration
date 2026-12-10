import { Vector2, type Vector2Like } from "three";

import type { BVH } from "@/library/bvh/BVH";
import type Bounds from "@/library/bvh/bounds";
import type { Edge } from "@/library/network/edge";
import type { NetworkEdge, NetworkNode } from "@/library/network/helpers";

// Each network reuses its marks across queries and BVH rebuilds.
const edgeVisits = new WeakMap<readonly NetworkEdge[], { marks: Uint32Array; stamp: number }>();
const branchDegrees = new WeakMap<BVH<NetworkNode>, Float64Array>();

function getBranchDegrees(bvh: BVH<NetworkNode>): Float64Array {
    const cached = branchDegrees.get(bvh);
    if (cached) return cached;

    const tree = bvh.Compact;
    const degrees = new Float64Array(tree.length);
    for (let index = tree.length - 1; index >= 0; index--) {
        const { childIdx, primitives } = tree[index];
        degrees[index] = childIdx
            ? degrees[childIdx] + degrees[childIdx + 1]
            : primitives.reduce((sum, node) => sum + node.incidentEdges.length, 0);
    }
    branchDegrees.set(bvh, degrees);
    return degrees;
}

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

        return currPos;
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

    /** Find boundary points by scanning the side with fewer incident-edge references. */
    findIntersections(bvh: BVH<NetworkNode>, edges: readonly NetworkEdge[]): Vector2Like[] {
        const { center, radius } = this;
        const tree = bvh.Compact;
        if (!bvh.primitives.length || radius <= 0 || !Number.isFinite(radius) ||
            !Number.isFinite(center.x) || !Number.isFinite(center.y)) return [];

        const root = tree[0].bounds;
        if (Math.sqrt(farthestDistanceSquared(root, center)) <= radius ||
            Math.sqrt(nearestDistanceSquared(root, center)) >= radius) return [];

        const degrees = getBranchDegrees(bvh);
        const insideNodes: NetworkNode[] = [];
        const outsideNodes: NetworkNode[] = [];
        const inside = [insideNodes];
        const outside = [outsideNodes];
        let insideDegree = 0;
        let outsideDegree = 0;

        const stack = [0];
        while (stack.length) {
            const index = stack.pop()!;
            const { bounds, childIdx, primitives } = tree[index];
            const degree = degrees[index];
            if (degree === 0) continue;

            if (index !== 0 && Math.sqrt(nearestDistanceSquared(bounds, center)) > radius) {
                outside.push(primitives);
                outsideDegree += degree;
            } else if (index !== 0 && Math.sqrt(farthestDistanceSquared(bounds, center)) < radius) {
                inside.push(primitives);
                insideDegree += degree;
            } else if (childIdx) {
                stack.push(childIdx, childIdx + 1);
            } else {
                // A mixed leaf needs point tests before its adjacency lists are opened.
                for (const node of primitives) {
                    const distance = this.SDF(node);
                    if (distance < 0) {
                        insideNodes.push(node);
                        insideDegree += node.incidentEdges.length;
                    } else if (distance > 0) {
                        outsideNodes.push(node);
                        outsideDegree += node.incidentEdges.length;
                    }
                }
            }
        }
        if (!insideDegree || !outsideDegree) return [];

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

        const points: Vector2Like[] = [];
        for (const nodes of insideDegree <= outsideDegree ? inside : outside) {
            for (const node of nodes) {
                for (const edge of node.incidentEdges) {
                    const id = edge.id;
                    if (marks[id] === stamp) continue;
                    marks[id] = stamp;
                    if (!this.intersects(edge)) continue;

                    const point = this.march(edge);
                    if (point) points.push(point);
                }
            }
        }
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
