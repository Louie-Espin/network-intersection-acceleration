import { Vector2, type Vector2Like } from "three";

import type Bounds from "@/library/bvh/bounds";
import { Edge } from "@/library/network/edge";

export function intersectsCircumference(bounds: Bounds, { x, y }: Vector2Like, radiusSquared: number): boolean {
    const { Min: min, Max: max } = bounds;
    const nearX = Math.max(min.x - x, 0, x - max.x);
    const nearY = Math.max(min.y - y, 0, y - max.y);
    if (nearX * nearX + nearY * nearY > radiusSquared)
        return false;

    const farX = Math.max(Math.abs(min.x - x), Math.abs(max.x - x));
    const farY = Math.max(Math.abs(min.y - y), Math.abs(max.y - y));
    return farX * farX + farY * farY >= radiusSquared;
}

/** Intersection nearest the outside endpoint of a visible-to-hidden segment. */
export function circleExitPoint(visible: Vector2, outside: Vector2, center: Vector2Like, radiusSquared: number): Vector2 {
    const direction = new Vector2().subVectors(outside, visible);
    const offset = new Vector2().subVectors(visible, center);
    const a = direction.lengthSq();
    const halfB = offset.dot(direction);
    const c = offset.lengthSq() - radiusSquared;
    const root = Math.sqrt(halfB * halfB - a * c);
    // Take the exit root even if the visible endpoint lies on the boundary.
    // Use the equivalent formula for positive halfB to avoid cancellation.
    const t = halfB > 0 ? -c / (root + halfB) : (root - halfB) / a;
    return offset.copy(visible).addScaledVector(direction, Math.min(t, 1));
}

class HitInfo {
    constructor(
        public hit: boolean = false,
        public angle: number = 0,
        public hitPoint: Vector2 = new Vector2(0, 0),
        public normal: Vector2 = new Vector2(0, 0),
    ) { }
}

export interface Viewport {
    intersects(ray: Edge): HitInfo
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
    intersects(ray: Edge): HitInfo {
        const { radius, center, dot } = this;
        const hit = new HitInfo(false);

        const offsetRayOrigin = new Vector2().subVectors(ray.origin, center); // ray.origin - circle.center

        /* Plug the parametric equation for the line segment into the equation for the circle */
        /* then rearrange as a quadratic equation, solving for "t" */
        const a: number = dot(ray.direction, ray.direction);
        if (a === 0) return hit; // A zero-length edge cannot cross the boundary.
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
