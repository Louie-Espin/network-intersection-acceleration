"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Mask, useMask } from "@react-three/drei";
import { Group, Matrix4, type InstancedMesh } from "three";
import type { BVH } from "@/library/bvh/BVH";
import type { Edge } from "@/library/network/edge";
import { profileHiddenNodeQuery, type QueryTimingSample } from "@/library/profiler";
import { hiddenNodeIntersections } from "@/library/viewport/hidden-nodes";

type CircleViewportProps = {
    radius: number; // in CSS pixels (zoom-independent)
    bvh: BVH<Edge> | null;
    onQuery: (sample: QueryTimingSample) => void;
};

/** Camera-centered overlay for the scene's non-rotating, XY-facing orthographic camera. */
function CircleViewport({ radius, bvh, onQuery }: CircleViewportProps) {
    const numSegments = 128; // # of tri's used to render circle/outline

    const group = useRef<Group>(null);
    const markers = useRef<InstancedMesh>(null);
    const markerTransform = useMemo(() => new Matrix4(), []);
    const markerCapacity = bvh?.primitives.length ?? 0;
    const previousQuery = useRef<{ bvh: BVH<Edge>; x: number; y: number; radius: number } | null>(null);
    const { width, height } = useThree(state => state.size);
    const exteriorStencil = useMask(1, true);

    // MapControls updates at priority -1, follow its camera before rendering
    useFrame(({ camera, viewport, size }) => {
        const root = group.current;
        if (!root) return;

        camera.getWorldPosition(root.position);
        root.position.z = 0;
        const view = viewport.getCurrentViewport(camera, root.position);
        // All child geometry is in CSS pixels; convert the entire overlay to scene units.
        const worldUnitsPerPixel = view.height / Math.max(size.height, 1);
        root.scale.setScalar(worldUnitsPerPixel);
        if (!bvh || size.height === 0) return;

        const { x, y } = root.position;
        const worldRadius = radius * worldUnitsPerPixel;
        const previous = previousQuery.current;
        // Ignore subpixel camera damping and compare with the last sampled view.
        const movementThreshold = worldUnitsPerPixel * 0.01;
        if (previous?.bvh === bvh &&
            Math.abs(previous.x - x) <= movementThreshold &&
            Math.abs(previous.y - y) <= movementThreshold &&
            Math.abs(previous.radius - worldRadius) <= movementThreshold)
            return;

        previousQuery.current = { bvh, x, y, radius: worldRadius };
        const markerMesh = markers.current;
        if (markerMesh) {
            const intersections = hiddenNodeIntersections(bvh, root.position, worldRadius);
            let index = 0;
            for (const point of intersections.values()) {
                // The viewport group is scaled from CSS pixels to world units.
                markerTransform.makeTranslation((point.x - x) / worldUnitsPerPixel, (point.y - y) / worldUnitsPerPixel, 0);
                markerMesh.setMatrixAt(index++, markerTransform);
            }
            markerMesh.count = index;
            markerMesh.instanceMatrix.needsUpdate = true;
        }

        onQuery(profileHiddenNodeQuery(bvh, root.position, worldRadius));
    });

    if (!Number.isFinite(radius) || radius <= 0) return null;
    return (
        <group ref={group}>
            <Mask id={1} frustumCulled={false}> {/* circular viewport mask */}
                <circleGeometry args={[radius, numSegments]} />
                <meshBasicMaterial depthTest={false} />
            </Mask>
            {/* white overlay: using 'transparent' render queue so the overlay covers translucent BVH panes too. */}
            <mesh renderOrder={1000} frustumCulled={false}>
                <planeGeometry args={[width * 1.01, height * 1.01]} />
                <meshBasicMaterial {...exteriorStencil} color="white" opacity={1} transparent depthTest={false} depthWrite={false} />
            </mesh>
            <mesh renderOrder={1001} frustumCulled={false}> {/* black outline */}
                <ringGeometry args={[Math.max(0, radius - 1), radius + 1, numSegments]} />
                <meshBasicMaterial color="black" transparent depthTest={false} depthWrite={false} />
            </mesh>
            <mesh renderOrder={1002} frustumCulled={false}> {/* white dot crosshair */}
                <circleGeometry args={[3]} />
                <meshBasicMaterial color="white" transparent depthTest={false} depthWrite={false} />
            </mesh>
            {markerCapacity > 0 && (
                <instancedMesh name="Hidden node markers" ref={markers} args={[undefined, undefined, markerCapacity]}
                               count={0} renderOrder={1003} frustumCulled={false}>
                    <circleGeometry args={[4.5, 20]} />
                    <meshBasicMaterial color="#0891b2" transparent depthTest={false} depthWrite={false} toneMapped={false} />
                </instancedMesh>
            )}
        </group>
    );
}

export default CircleViewport;
