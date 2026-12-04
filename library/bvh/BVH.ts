import { Center, type SplitStrategy } from "./split-strategy";
import Bounds, { type BoundedPrimitive } from "./bounds";

class NodeBVH<T extends BoundedPrimitive = BoundedPrimitive> {
    constructor(
        public bounds: Bounds = new Bounds(),
        public depth: number = 0,
        public edges: T[] = [],
        public childIdx: number = 0
    ) { }
}

class BVH<T extends BoundedPrimitive = BoundedPrimitive> {

    private bvh: NodeBVH<T>[] = [];
    private max_depth:  number = 7;
    private num_leaves: number = 5;

    /**
     * Build a hierarchy of bounded primitives.
     * @param edges - primitives with bounds and a position used for partitioning
     * @param maxDepth - maximum depth of the BVH tree
     * @param numLeaves - target maximum leaf size (depth limits or coincident points may prevent splitting)
     * @param strategy - split implementation; defaults to longest-axis midpoint
     */
    constructor(edges: T[], maxDepth = 7, numLeaves = 5, private readonly strategy: SplitStrategy = new Center()) {
        // set bvh options TODO create an options object param
        this.max_depth  = maxDepth;
        this.num_leaves = numLeaves;

        // create a root bounding box - encloses every edge in the graph
        const bounds: Bounds = new Bounds();
        edges.forEach(edge => bounds.updateBounds(edge.bounds));

        // Split the root using the selected strategy and build limits.
        this.bvh.push(new NodeBVH(bounds, 0, edges));
        this.Split(this.bvh[0]);
    }

    /**
     * Get the computed BVH in compact form (i.e. a continuous array of BVH nodes)
     */
    get Compact(): NodeBVH<T>[] {
        return this.bvh;
    }

    /**
     *  Traverse the compact hierarchy
     */
    Traverse(): NodeBVH<T>[] {
        const res = new Array<NodeBVH<T>>();

        // BFS - o(v)
        const queue = new Array<NodeBVH<T>>();
        queue.push(this.bvh[0]);
        while (queue.length) {
            const curr = queue.shift();
            if (!curr) continue;
            res.push(curr);

            if (curr.childIdx !== 0) {
                queue.push(this.bvh[curr.childIdx], this.bvh[curr.childIdx + 1]);
            }
        }

        return res;
    }

    /** Build inputs, in their original order. */
    get primitives(): readonly T[] {
        return this.bvh[0].edges;
    }

    /** Visit primitives in leaves whose bounds pass the predicate. Rejecting a box prunes its subtree. */
    forEachCandidate(acceptsBounds: (bounds: Bounds) => boolean, visit: (primitive: T) => void): void {
        if (!this.primitives.length) return;
        const stack = [0];
        while (stack.length) {
            const { bounds, childIdx, edges } = this.bvh[stack.pop()!];
            if (!acceptsBounds(bounds)) continue;
            if (childIdx) {
                stack.push(childIdx, childIdx + 1);
            } else {
                for (const primitive of edges) visit(primitive);
            }
        }
    }

    private Split(parent: NodeBVH<T>, depth: number = 0 ): void {
        if (depth >= this.max_depth || parent.edges.length <= this.num_leaves)
            return;

        const groups = this.strategy.split(parent.edges);
        if (!groups) return;

        // Siblings are adjacent in the compact array; zero marks a leaf.
        parent.childIdx = this.bvh.length;
        const [childA, childB] = groups.map(edges => {
            const bounds = new Bounds();
            edges.forEach(edge => bounds.updateBounds(edge.bounds));
            return new NodeBVH(bounds, depth + 1, edges);
        });

        // update the BVH & continue splitting recursively
        this.bvh.push(childA);
        this.bvh.push(childB);
        this.Split(childA, depth + 1);
        this.Split(childB, depth + 1);
    }
}

export { BVH, NodeBVH };
