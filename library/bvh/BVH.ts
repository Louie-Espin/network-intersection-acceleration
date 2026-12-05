import type { Vector2Like } from "three";
import { Center, type SplitStrategy } from "@/library/bvh/split-strategy";
import Bounds from "@/library/bvh/bounds";

class NodeBVH<T extends Vector2Like> {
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
    readonly strategy: SplitStrategy = new Center()

    /**
     * Build a hierarchy of bounded primitives.
     * @param primitives - primitives with bounds and a position used for partitioning
     * @param maxDepth - maximum depth of the BVH tree
     * @param numLeaves - target maximum leaf size (depth limits or coincident points may prevent splitting)
     * @param strategy - split implementation; defaults to longest-axis midpoint
     */
    constructor(primitives: T[], maxDepth = 7, numLeaves = 5, strategy: SplitStrategy) {
        // set bvh options TODO create an options object param
        this.max_depth  = maxDepth;
        this.num_leaves = numLeaves;
        this.strategy = strategy;

        // create a root bounding box - encloses every primitive in the graph
        const bounds: Bounds = new Bounds();
        primitives.forEach((n) => bounds.updateBounds({ x: n.x, y: n.y }));

        // Split the root using the selected strategy and build limits.
        this.bvh.push(new NodeBVH(bounds, 0, primitives, 0));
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
        if (!this.primitives.length) return;
        const stack = [0];
        while (stack.length) {
            const { bounds, childIdx, primitives } = this.bvh[stack.pop()!];
            if (!acceptsBounds(bounds))
                continue;
            if (childIdx)
                stack.push(childIdx, childIdx + 1);
            else
                for (const p of primitives) visit(p);
        }
    }

    private Split(parent: NodeBVH<T>, depth: number = 0 ): void {
        if (depth >= this.max_depth || parent.primitives.length <= this.num_leaves)
            return;

        const groups = this.strategy.split(parent.primitives);
        if (!groups) return;

        // Siblings are adjacent in the compact array; zero marks a leaf.
        parent.childIdx = this.bvh.length;
        const [childA, childB] = groups.map(nodes => {
            const bounds = new Bounds();
            nodes.forEach(node => bounds.updateBounds(node));
            return new NodeBVH(bounds, depth + 1, nodes);
        });

        // update the BVH & continue splitting recursively
        this.bvh.push(childA);
        this.bvh.push(childB);
        this.Split(childA, depth + 1);
        this.Split(childB, depth + 1);
    }
}

export { BVH, NodeBVH };