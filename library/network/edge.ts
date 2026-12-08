import { Vector2 } from "three";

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
export class Edge {
    readonly source: string;
    readonly target: string;
    readonly source_group: string;
    readonly target_group: string;
    readonly origin: Vector2;
    readonly end: Vector2;
    readonly direction: Vector2;
    readonly midpoint: Vector2;
    readonly lengthSqr: number;

    constructor(data: EdgeData) {
        this.source = String(data.source);
        this.target = String(data.target);
        this.source_group = String(data.source_group);
        this.target_group = String(data.target_group);
        this.origin = new Vector2(data.x1, data.y1);
        this.end = new Vector2(data.x2, data.y2);
        this.direction = new Vector2().subVectors(this.end, this.origin).normalize();
        this.lengthSqr = new Vector2().subVectors(this.end, this.origin).lengthSq();
        this.midpoint = new Vector2(data.x1 / 2 + data.x2 / 2, data.y1 / 2 + data.y2 / 2);
    }

    get x1(): number { return this.origin.x; }
    get y1(): number { return this.origin.y; }
    get x2(): number { return this.end.x; }
    get y2(): number { return this.end.y; }

    at(t: number, target = new Vector2()): Vector2 {
        return target.copy(this.origin).addScaledVector(this.direction, t);
    }
}

export default Edge;
