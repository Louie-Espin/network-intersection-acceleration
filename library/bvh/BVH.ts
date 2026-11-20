import { Vector2, Vector2Like } from "three"
import { Center, type SplitStrategy } from "./split-strategy"
import Bounds from "./bounds"

class NodeBVH {
    constructor(
        public bounds: Bounds = new Bounds(),
        public depth: number = 0,
        public nodes: Vector2Like[] = [],
        public childIdx: number = 0
    ) { }
}

class Ray {
    constructor(
        public origin: Vector2,
        public dir: Vector2,
        public invDir: Vector2 = new Vector2(1,1).divide(dir) // (1 / dir)
    ) { }
}



 class BVH {

    private bvh: NodeBVH[] = [];
    private max_depth:  number = 7;
    private num_leaves: number = 5;

    /**
     * Construct a Bounding Volume Hierarchy based on the vertices of a network & a set of {...options} TODO add options
     * @param nodes - a list of all points in the network
     * @param maxDepth - maximum depth of the BVH tree
     * @param numLeaves - target maximum leaf size (depth limits or coincident points may prevent splitting)
     * @param strategy - split implementation; defaults to longest-axis midpoint
     */
    constructor(nodes: Vector2Like[], maxDepth = 7, numLeaves = 5, private readonly strategy: SplitStrategy = new Center()) {
        // set bvh options TODO create an options object param
        this.max_depth  = maxDepth;
        this.num_leaves = numLeaves;

        // create a root bounding box - encloses every node in the graph
        const bounds: Bounds = new Bounds();
        nodes.forEach((n) => bounds.updateBounds({ x: n.x, y: n.y }));

        // Split the root using the selected strategy and build limits.
        this.bvh.push({ bounds: bounds, depth: 0, nodes: nodes, childIdx: 0 });
        this.Split(this.bvh[0]);
    }

    /**
     * Get the computed BVH in compact form (i.e. a continuous array of BVH nodes)
     */
    get Compact(): NodeBVH[] {
        return this.bvh;
    }

    /**
     *  Traverse the compact hierarchy
     */
    Traverse(): NodeBVH[] {
        const res = new Array<NodeBVH>();

        // BFS - o(v)
        const queue = new Array<NodeBVH>();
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

    private Split(parent: NodeBVH, depth: number = 0 ): void {
        if (depth >= this.max_depth || parent.nodes.length <= this.num_leaves)
            return;

        const groups = this.strategy.split(parent.nodes);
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

    public Trace(ray: Ray) {
        const dist: number = Infinity;
        const stack: NodeBVH[] = new Array<NodeBVH>(this.max_depth);
        stack.push(this.bvh[0]);

        while (stack.length) {
            const curr = stack.pop()!;
            const test = this.RayBoxIntersection(ray, curr.bounds)

            if (test) {
                if (curr.childIdx == 0) {
                    curr.nodes.forEach(({ x, y }: Vector2Like, i: number) => {
                        /* check if curr node is collinear with ray TODO: do proper ray-triangle intersection test */
                        const V: Vector2 = new Vector2().subVectors({ x, y }, ray.origin); // V = P-O
                        const D: Vector2 = ray.dir.clone().normalize();
                        const t = V.dot(D); // t = V⋅D = (P-O)⋅D
                        // TODO: calculate Closest Point
                        //  Q = O + (D * t)
                        // TODO: Check if distance between P and Q is practically zero
                        //  float distSquared = distanceSquared(P, Q)
                        //  if distSquared <= (epsilon * epsilon): return true
                    })
                }
            }
        }

        return dist;
    }

    /**
     * Ray-Box intersection using the 'slab method'.
     * [source](https://tavianator.com/2022/ray_box_boundary.html)
     * @param {Ray} ray
     * @param {Bounds} box
     */
    private RayBoxIntersection(ray: Ray, box: Bounds): number {
        const tMin: Vector2 = new Vector2().subVectors(box.Min, ray.origin).multiply(ray.invDir); // (boxMin - origin) / dir
        const tMax: Vector2 = new Vector2().subVectors(box.Max, ray.origin).multiply(ray.invDir); // (boxMax - origin) / dir
        const t1: Vector2 = tMin.clone().min(tMax); // min(tMin, tMax)
        const t2: Vector2 = tMin.clone().max(tMax); // max(tMin, tMax)
        const distFar  = Math.min(t2.x, t2.y);
        const distNear = Math.max(t1.x, t1.y);

        if (distFar > 0 && distFar >= distNear) return distNear;
        else return Infinity;
    }
}

export { BVH, NodeBVH };