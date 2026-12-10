"use client";

import { useRef } from "react";
import { useFrame, useThree, type RootState } from "@react-three/fiber";
import { Mask, useMask } from "@react-three/drei";
import { DynamicDrawUsage, Matrix4, Vector2, type Group, type InstancedMesh, type Vector2Like } from "three";

import type { BVH } from "@/library/bvh/BVH";
import type { NetworkEdge, NetworkNode } from "@/library/network/helpers";
import { profileIntersectionQuery, type QueryTimingSample } from "@/library/profiler";
import { CircleViewport } from "@/library/viewport/viewport";
import { useSDFContext } from "@/components/context/sdf-context";

type CircleViewportProps = {
    radius: number; // in CSS pixels (zoom-independent)
    bvh: BVH<NetworkNode>;
    edges: readonly NetworkEdge[];
    showIntersections: boolean;
    onQueryTiming: (sample: QueryTimingSample) => void;
};

type ViewportQueryState = { bvh: BVH<NetworkNode>, edges: readonly NetworkEdge[], markersMesh: InstancedMesh, circle: CircleViewport };

/** Camera-centered circle overlay with intersection point markers */
function CircleViewportRender({ radius, bvh, edges, showIntersections, onQueryTiming }: CircleViewportProps) {
    const numSegments = 128; // # of tri's used to render circle/outline

    const { epsilon, maxSteps, viewport } = useSDFContext();
    const viewportRef = useRef<Group>(null);
    const markersRef = useRef<InstancedMesh>(null);
    const { width, height } = useThree(state => state.size);
    const exteriorStencil = useMask(1, true);

    /* Track the latest viewport-intersection query */
    const cachedQuery = useRef<ViewportQueryState | null>(null);

    function updateIntersectionMarkers(markersMesh: InstancedMesh, { x, y }: Vector2Like, worldUnitsPerPixel: number) {
        const worldRadius = radius * worldUnitsPerPixel;
        if (!edges.length || !Number.isFinite(worldRadius) || worldRadius <= 0) {
            cachedQuery.current = null;
            markersMesh.count = 0;
            return;
        }

        /* Reuse the markers while the query inputs and mesh are unchanged. */
        const prev = cachedQuery.current;
        if (prev?.bvh === bvh && prev.edges === edges && prev.markersMesh === markersMesh &&
            prev.circle.radius === worldRadius && prev.circle.center.x === x && prev.circle.center.y === y)
            return;

        /* Generate a new circle with worldRadius & center, then find intersection points */
        const circle = new CircleViewport(worldRadius, new Vector2(x, y), epsilon, maxSteps);
        const { points, timing } = profileIntersectionQuery(circle, bvh, edges);
        cachedQuery.current = { bvh, edges, markersMesh, circle };
        onQueryTiming(timing);
        markersMesh.count = points.length;
        if (!points.length) return;

        /* Convert world-space hits to the overlay's pixel coordinates. */
        const matrix = new Matrix4();
        points.forEach((point, index) => {
            matrix.makeTranslation(
                (point.x - x) / worldUnitsPerPixel,
                (point.y - y) / worldUnitsPerPixel,
                0
            );
            markersMesh.setMatrixAt(index, matrix);
        });
        markersMesh.instanceMatrix.needsUpdate = true;
    }

    /* At each frame, follow the camera after MapControls updates it. */
    useFrame(({ camera }: RootState) => {
        const viewport = viewportRef.current;
        const mesh = markersRef.current;
        if (!viewport || !mesh) return;

        /* set viewport to follow the camera (with z = 0) */
        camera.getWorldPosition(viewport.position);
        viewport.position.z = 0;

        /* scale the viewport according to camera zoom */
        const worldUnitsPerPixel = 1 / camera.zoom;
        viewport.scale.setScalar(worldUnitsPerPixel);

        /* Recalculate viewport-intersections */
        updateIntersectionMarkers(mesh, viewport.position, worldUnitsPerPixel);
    });

    if (!Number.isFinite(radius) || radius <= 0) return null;
    return (
        <group ref={viewportRef}>
            <Mask id={1} frustumCulled={false}> {/* circular viewport mask */}
                <circleGeometry args={[radius, numSegments]} />
                <meshBasicMaterial depthTest={false} />
            </Mask>
            {/* white overlay: using 'transparent' render queue so the overlay covers translucent BVH panes too. */}
            <mesh renderOrder={1000} frustumCulled={false} visible={true} >
                <planeGeometry args={[width * 1.01, height * 1.01]} />
                <meshBasicMaterial {...exteriorStencil} color="white" transparent depthTest={false} depthWrite={false} />
            </mesh>
            <mesh renderOrder={1001} frustumCulled={false}> {/* black outline */}
                <ringGeometry args={[Math.max(0, radius - 1), radius + 0.5, numSegments]} />
                <meshBasicMaterial color="gray" transparent depthTest={false} depthWrite={false} />
            </mesh>
            <mesh renderOrder={1002} frustumCulled={false}> {/* white dot crosshair */}
                <circleGeometry args={[3]} />
                <meshBasicMaterial color="white" transparent depthTest={false} depthWrite={false} />
            </mesh>
            <instancedMesh renderOrder={1003} frustumCulled={false} visible={showIntersections}
                           ref={markersRef} args={[undefined, undefined, edges.length]} count={0}
                           instanceMatrix-usage={DynamicDrawUsage}
            >
                <circleGeometry args={[4, 16]} />
                <meshBasicMaterial color="#d97706" transparent depthTest={false} depthWrite={false} toneMapped={false} />
            </instancedMesh>
        </group>
    );
}

export default CircleViewportRender;
