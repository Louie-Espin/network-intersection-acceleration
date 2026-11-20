import { Vector2, Vector2Like } from "three";

class Bounds {

    #_max: Vector2 = new Vector2(-Infinity, -Infinity);
    #_min: Vector2 = new Vector2(+Infinity, +Infinity);

    constructor() {}

    updateBounds({x, y}: Vector2Like) {
        this.#_max.max({ x, y });
        this.#_min.min({ x, y });
    }

    get Min(): Vector2 {
        return this.#_min;
    }

    get Max(): Vector2 {
        return this.#_max;
    }

    get Center(): Vector2 {
        return new Vector2().addVectors(this.#_max, this.#_min).multiplyScalar(0.5)
    }

    get Size(): Vector2 {
        const w = Math.abs(this.#_max.x - this.#_min.x);
        const h = Math.abs(this.#_max.y - this.#_min.y);
        return new Vector2(w, h);
    }

    get HalfPerimeter(): number {
        return (this.Max.x - this.Min.x) + (this.Max.y - this.Min.y);
    }
}

export default Bounds;