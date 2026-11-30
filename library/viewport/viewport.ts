import Bounds from '@/library/bvh/bounds'
import { Vector2, Vector2Like, Ray } from "three";

class HitInfo {
    constructor(
        public hit: boolean = false,
        public angle: number = 0,
        public hitPoint: Vector2 = new Vector2(0, 0),
        public normal: Vector2 = new Vector2(0, 0),
    ) { }
}

export interface Viewport {
    shape<T>(): T
    intersects(ray: Ray): HitInfo
    bounds(): Bounds
}

export class CircleViewport implements Viewport {

    constructor(
        public radius: number,
        public center: Vector2
    ) { }

    dot(a: Vector2Like, b: Vector2Like): number {
        return (a.x * b.x) + (a.y * b.y);
    }

    /**
     * For a given ray, performs a line-circle intersection test and returns any hit information.
     * @param ray
     */
    intersects(ray: Ray): HitInfo {
        const { radius, center, dot } = this;
        const hit = new HitInfo(false);

        const offsetRayOrigin = new Vector2().subVectors(ray.origin, center); // ray.origin - circle.center

        /* Plug the parametric equation for the line segment into the equation for the circle */
        /* then rearrange as a quadratic equation, solving for "t" */
        const a: number = dot(ray.direction, ray.direction);
        const b: number = 2 * dot(offsetRayOrigin, ray.direction);
        const c: number = dot(offsetRayOrigin, offsetRayOrigin) - radius * radius;
        const discriminant: number = b * b - 4 * a * c;

        /* Solve for t with the quadratic equation. */
        const t1 = (-b + Math.sqrt(discriminant)) / (2 * a);
        const t2 = (-b - Math.sqrt(discriminant)) / (2 * a);

        /* If the discriminant is < 0, the line segment does not intersect. */
        if (discriminant < 0) return hit;

        /* If the edge is passing through the viewport, but neither node is visible, ignore it */
        if ((t1 >= 0 && t1 <= 1) && (t2 >= 0 && t2 <= 1)) return hit;

        /* If the segment intersects at point t1. */
        if (t1 >= 0 && t1 <= 1) {
            // Get x and y by plugging t1 into the parametric line equation.
            hit.hit = true;
            hit.hitPoint = new Vector2().copy(ray.origin).addScaledVector(ray.direction, t1); // ray.at(t1)
            hit.normal = new Vector2().subVectors(hit.hitPoint, center).normalize(); // norm(hitPoint - center);
            hit.angle = Math.atan2(hit.normal.y, hit.normal.x); // FIXME: Math uses (y,x) but prev code runs atan2(x,y)

            return hit;
        }

        /* If the segment intersects at point t2. */
        if (t2 >= 0 && t2 <= 1) {
            // Get x and y by plugging t2 into the parametric line equation
            hit.hit = true;
            hit.hitPoint = new Vector2().copy(ray.origin).addScaledVector(ray.direction, t2); // ray.at(t2)
            hit.normal = new Vector2().subVectors(hit.hitPoint, center).normalize(); // norm(hitPoint - center);
            hit.angle = Math.atan2(hit.normal.y, hit.normal.x); // FIXME: Math uses (y,x) but prev code runs atan2(x,y)

            return hit;
        }

        // Else there is no intersection.
        return hit;
    }

}