import type { Vector2Like } from "three";
import { Center, type SplitStrategy } from "@/library/bvh/split-strategy";
import Bounds from "@/library/bvh/bounds";

class NodeBVH<T extends Vector2Like = Vector2Like> {
    constructor(
        public bounds: Bounds = new Bounds(),
        public depth: number = 0,
        public primitives: T[] = [],
        public childIdx: number = 0
    ) { }
}

class BVH<T extends Vector2Like = Vector2Like> {

    private bvh: NodeBVH<T>[] = [];
    readonly max_depth:  number = 7;
    readonly num_leaves: number = 5;
    readonly strategy: SplitStrategy;

    /**
     * Build a hierarchy of points.
     * @param primitives - point positions used for partitioning and bounds
     * @param maxDepth - maximum depth of the BVH tree
     * @param numLeaves - target maximum leaf size (depth limits or coincident points may prevent splitting)
     * @param strategy - split implementation; defaults to longest-axis midpoint
     */
    constructor(primitives: T[], maxDepth = 7, numLeaves = 5, strategy: SplitStrategy = new Center()) {
        // set bvh options TODO create an options object param
        this.max_depth  = maxDepth;
        this.num_leaves = numLeaves;
        this.strategy = strategy;

        // Split the root using the selected strategy and build limits.
        this.bvh.push(new NodeBVH(this.createBounds(primitives), 0, primitives, 0));
        this.Split(this.bvh[0]);
    }

    /** Get the computed BVH in compact form (i.e. a continuous array of BVH nodes) */
    get Compact(): NodeBVH<T>[] {
        return this.bvh;
    }

    /** Get the input primitives (e.g. nodes, edges, etc.) in their original order */
    get primitives(): readonly T[] {
        return this.bvh[0].primitives;
    }

    /** Visit primitives in BVH leaves if their bounds pass the predicate */
    forEachCandidate(acceptsBounds: (bounds: Bounds) => boolean, visit: (primitive: T) => void): void {
        this.forEachLeaf(acceptsBounds, primitives => {
            for (const primitive of primitives) visit(primitive);
        });
    }

    /** Visit leaves if their bounds and their ancestors' bounds pass the predicate. */
    forEachLeaf(
        acceptsBounds: (bounds: Bounds, index: number) => boolean,
        visit: (primitives: readonly T[], index: number) => void,
    ): void {
        if (!this.primitives.length) return;
        const stack = [0];
        while (stack.length) {
            const index = stack.pop()!;
            const { bounds, childIdx, primitives } = this.bvh[index];
            if (!acceptsBounds(bounds, index))
                continue;
            if (childIdx)
                stack.push(childIdx, childIdx + 1);
            else
                visit(primitives, index);
        }
    }

    /** Helper - creates bounds for a given set of points. */
    private createBounds(primitives: readonly T[]): Bounds {
        const bounds = new Bounds();
        for (const primitive of primitives) bounds.updateBounds(primitive);
        return bounds;
    }

    private Split(parent: NodeBVH<T>, depth: number = 0 ): void {
        if (depth >= this.max_depth || parent.primitives.length <= this.num_leaves)
            return;

        const groups = this.strategy.split(parent.primitives);
        if (!groups) return;

        // Siblings are adjacent in the compact array; zero marks a leaf.
        parent.childIdx = this.bvh.length;
        const [childA, childB] = groups.map(primitives =>
            new NodeBVH(this.createBounds(primitives), depth + 1, primitives),
        );

        // update the BVH & continue splitting recursively
        this.bvh.push(childA);
        this.bvh.push(childB);
        this.Split(childA, depth + 1);
        this.Split(childB, depth + 1);
    }
}

export { BVH, NodeBVH };
