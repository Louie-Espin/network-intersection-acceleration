import { Vector2, type Vector2Like } from "three";
import Bounds from "@/library/bvh/bounds";

export type EdgeData = {
    source: string | number;
    target: string | number;
    source_group: string | number;
    target_group: string | number;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
};

/** Network segment. Treat its geometry as fixed after building a BVH. */
export class Edge implements Vector2Like {
    readonly source: string;
    readonly target: string;
    readonly source_group: string;
    readonly target_group: string;
    readonly origin: Vector2;
    readonly end: Vector2;
    /** Deliberately unnormalized: t=1 must reach the target endpoint. */
    readonly direction: Vector2;
    readonly midpoint: Vector2;
    readonly bounds: Bounds;

    constructor(data: EdgeData) {
        if (![data.x1, data.y1, data.x2, data.y2].every(Number.isFinite))
            throw new Error("Edge coordinates must be finite numbers");

        this.source = String(data.source);
        this.target = String(data.target);
        this.source_group = String(data.source_group);
        this.target_group = String(data.target_group);
        this.origin = new Vector2(data.x1, data.y1);
        this.end = new Vector2(data.x2, data.y2);
        this.direction = new Vector2().subVectors(this.end, this.origin);
        this.midpoint = new Vector2(data.x1 / 2 + data.x2 / 2, data.y1 / 2 + data.y2 / 2);
        this.bounds = new Bounds();
        this.bounds.updateBounds(this.origin);
        this.bounds.updateBounds(this.end);
    }

    get x1(): number { return this.origin.x; }
    get y1(): number { return this.origin.y; }
    get x2(): number { return this.end.x; }
    get y2(): number { return this.end.y; }

    // Split strategies use these midpoint coordinates, not the endpoint bounds.
    get x(): number { return this.midpoint.x; }
    get y(): number { return this.midpoint.y; }

    at(t: number, target = new Vector2()): Vector2 {
        return target.copy(this.origin).addScaledVector(this.direction, t);
    }
}

export default Edge;
