"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Mask, useMask } from "@react-three/drei";
import { Group } from "three";

export type CircleViewportProps = {
    radius: number; // in CSS pixels (zoom-independent)
};

/** Camera-centered overlay for the scene's non-rotating, XY-facing orthographic camera. */
export default function CircleViewport({ radius }: CircleViewportProps) {
    const numSegments = 128; // # of tri's used to render circle/outline

    const group = useRef<Group>(null);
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
        root.scale.setScalar(view.height / Math.max(size.height, 1));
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
        </group>
    );
}
