import Bounds, { type BoundedPrimitive } from "./bounds";

type Partition<T> = [T[], T[]] | null;
type Axis = "x" | "y";

/* Interface for node split strategies using 'OOP Strategy Pattern' */
export interface SplitStrategy {
    split<T extends BoundedPrimitive>(nodes: T[]): Partition<T>
}

/* Strategy: Center - splits a set into two by cutting their area in the middle */
export class Center implements SplitStrategy {
    split<T extends BoundedPrimitive>(nodes: T[]): Partition<T> {
        const bounds = new Bounds();
        for (const node of nodes)
            bounds.updateBounds(node.bounds);
        const size = bounds.Size;
        const axis: Axis = size.x > size.y ? "x" : "y";
        const center = bounds.Center[axis];
        const left: T[] = [], right: T[] = [];
        for (const node of nodes)
            (node[axis] < center ? left : right).push(node);

        return left.length && right.length ? [left, right] : null;
    }

}

/* Strategy: Surface Area Heuristic (SAH) -
    Sweep all distinct-coordinate boundaries on both axes.
    Prefix/suffix bounds make each sweep linear after sorting: O(n log n) per split.
    Minimize cost: Nleft * perimeter(left) + Nright * perimeter(right).
    Parent measure and traversal cost are constant across candidates.
    FIXME: Leaf size is a build constraint, so split even if a leaf would cost less.
     Update SAH implementation to compare the cost of splitting vs. keeping a leaf. Only split if the cost is cheaper.
 */
export class SAH implements SplitStrategy {
    /**
     * Return the half-perimeter of the union of bounds for each prefix.
     *
     *  The 2D equivalent of a 3D surface area is the perimeter: `2(w + h)`.
     *  Here, the common factor `2` is ignored since we are comparing split costs
     *
     * @param primitives - Items with bounds enclosing their full extent
     */
    boundsMeasure(primitives: BoundedPrimitive[]): number[] {
        const bounds = new Bounds();
        return primitives.map(primitive => {
            bounds.updateBounds(primitive.bounds);
            return bounds.HalfPerimeter;
        });
    }

    /**
     * split: partition nodes based on the most cost-effective surface area & node count (SAH)
     *
     * 1. Sort primitive positions by `x`, then separately by `y`.
     * 2. For each ordering, compute bounding boxes for every prefix and suffix.
     * 3. Evaluate each split using `cost = leftCount × leftPerimeter + rightCount × rightPerimeter`
     * 4. Choose the split with the lowest cost across both axes.
     *
     * FIXME: currently tests ALL possible splits. For quicker construction times, add a `NumTestsPerAxis` limit.
     *  For such an implementation, check out [Sebastian Lague's Ray Tracing](https://youtu.be/C1H4zIiCOaI?si=6ugAQ3THi6Efi9cm)
     * @param nodes
     */
    split<T extends BoundedPrimitive>(nodes: T[]): Partition<T> {
        if (nodes.length < 2) return null;

        let bestCost = Infinity;
        let bestOrder: T[] | undefined;
        let bestIndex = 0;

        for (const axis of ["x", "y"] as const) {
            const sorted = [...nodes].sort((a, b) => a[axis] - b[axis]);
            const prefix = this.boundsMeasure(sorted);
            const suffix = this.boundsMeasure([...sorted].reverse()).reverse();
            for (let i = 1; i < sorted.length; i++) {
                if (sorted[i - 1][axis] === sorted[i][axis]) continue;
                const cost = i * prefix[i - 1] + (sorted.length - i) * suffix[i];
                if (cost < bestCost) {
                    bestCost = cost;
                    bestOrder = sorted;
                    bestIndex = i;
                }
            }
        }

        // Coincident midpoints have no valid midpoint split.
        return bestOrder ? [bestOrder.slice(0, bestIndex), bestOrder.slice(bestIndex)] : null;
    }

}

export type SplitStrategies = "center" | "SAH";

export function createSplitStrategy(strategy: SplitStrategies): SplitStrategy {
    return strategy === "SAH" ? new SAH() : new Center();
}
