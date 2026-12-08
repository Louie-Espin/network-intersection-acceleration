"use client"

import { useEffect, useMemo, useState, useRef, ReactNode } from "react";
import { Vector2Like } from "three";
import { Canvas } from "@react-three/fiber";
import { MapControls } from "@react-three/drei";
import * as d3 from "d3";

import NetworkGeometry from "@/components/network-geometry";
import BvhRender from "@/components/bvh-render";
import CameraAdjust from "@/components/camera-adjust";
import CircleViewportRender from "@/components/viewport/circle-viewport";
import { useBVHContext } from "@/components/context/bvh-context";
import { useViewContext } from "@/components/context/view-context";

import { BVH } from "@/library/bvh/BVH";
import { createSplitStrategy } from "@/library/bvh/split-strategy";
import { delaunayNetwork, parseNetwork, type Network } from "@/library/network/helpers";

type SceneProps = { children?: ReactNode }

export default function Scene({ children }: SceneProps) {
    const controlsRef = useRef(null);
    const { url, maxDepth, maxLeaf, strategy } = useBVHContext();
    const { showBVH, bvhVisibleDepth, showDelaunay, showNetwork } = useViewContext();
    const [network, setNetwork] = useState<Network>({ nodes: [], edges: [] });

    /* Fetching .CSV data */
    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        d3.text(url, { signal })
            .then(res => (!signal.aborted) && setNetwork(parseNetwork(res)))
            .catch(err => (!signal.aborted) && console.error(err))
        return () => controller.abort();
    }, [url]);

    /* Create a delaunay triangulation based on the parsed set of network nodes */
    const triangles: Uint32Array = useMemo((): Uint32Array => delaunayNetwork(network.nodes), [network.nodes])

    /* Re-Instantiate BVH when nodes change FIXME - WARNING: all BVH state will be wiped whenever deps change */
    const bvh = useMemo(
        () => new BVH(network.nodes, maxDepth, maxLeaf, createSplitStrategy(strategy)),
        [network.nodes, maxDepth, maxLeaf, strategy]
    );

    /* On BVH change: update viewport bounds */
    const { center, scale } = useMemo((): { center: Vector2Like, scale: Vector2Like } => {
        if (!bvh.primitives.length)
            return { center: { x: 0, y: 0 }, scale: { x: 0, y: 0 } };

        return {
            center: bvh.Compact[0].bounds.Center,
            scale: bvh.Compact[0].bounds.Size
        };
    }, [bvh]);

    return (
        <div className="w-screen h-screen relative">
            <Canvas id="canvas-layer" className="absolute inset-0 z-0 cursor-crosshair" gl={{ stencil: true }}
                orthographic camera={{ position: [center.x, center.y, 100], near: 0.1, far: 1000 }}
            >
                <color attach="background" args={["#0f172a"]} />
                <NetworkGeometry network={network} triangles={triangles} showDelaunay={showDelaunay} showNetwork={showNetwork} />
                <BvhRender bvh={bvh.Compact ?? []} depth={Math.min(bvhVisibleDepth, maxDepth)} showBVH={showBVH} />
                <MapControls makeDefault enableRotate={false} screenSpacePanning ref={controlsRef} />
                <CameraAdjust center={center} scale={scale} controlsRef={controlsRef} />
                <CircleViewportRender radius={200} bvh={bvh} edges={network.edges} showIntersections={showNetwork} />
            </Canvas>
            <div id="ui-layer" className="w-screen h-screen absolute inset-0 z-50 pointer-events-none">
                {children}
            </div>
        </div>
    );
}
