"use client"

import { useEffect, useMemo, useState, useRef, ReactNode } from "react";
import { Vector2Like } from "three";
import { Canvas } from "@react-three/fiber";
import { MapControls } from "@react-three/drei";
import { DSVParsedArray } from "d3";
import * as d3 from "d3";

import NetworkGeometry from "@/components/network-geometry";
import BvhRender from "@/components/bvh-render";
import CameraAdjust from "@/components/camera-adjust";
import CircleViewport from "@/components/viewport/circle-viewport";
import { useBVHContext } from "@/components/context/bvh-context";
import { useViewContext } from "@/components/context/view-context";

import { BVH } from "@/library/bvh/BVH";
import { Center, SAH, type SplitStrategy } from "@/library/bvh/split-strategy";

const strategyFactories = {
    center: () => new Center(),
    SAH: () => new SAH(),
} satisfies Record<SplitStrategies, () => SplitStrategy>;

type SceneProps = {
    children?: ReactNode
}

/**
 * Parses a DSV Array of Edges into a Network of separate node-edge declarations.
 * @param data
 */
function parseNetwork(data?: DSVParsedArray<object>): Network {
    if (!data || !data.length)
        return { nodes: [], edges: [] }

    /* filter data for valid [x-y] coordinates TODO filter for valid source-target attrs?  */
    const filtered = data.filter(({x1, x2, y1, y2}) => [x1,x2,y1,y2].every(isFinite))

    /* Group source & target node ids */
    const source: d3.InternSet = d3.union(filtered.map(d => d["source"])); // FIXME: hard-coded attr
    const target: d3.InternSet = d3.union(filtered.map(d => d["target"])); // FIXME: hard-coded attr

    /* Form an edge list with only [source, target] values */
    const edges = filtered.map(d => ({ source: d["source"], target: d["target"] }));

    /* Form a set of all unique nodes from the data */
    const nodes = Array.from(source.union(target)).map((id: string) => {
        const direction = source.has(id) ? "source" : "target";
        const edge = filtered.find(edge => edge[direction] == id);

        if (!edge) throw Error("Error parsing network: node-edge mismatch!");

        return {
            id: id,
            group: edge[`${direction}_group`],
            x: (direction == "source" ? edge["x1"] : edge["x2"]),
            y: (direction == "source" ? edge["y1"] : edge["y2"]),
        };
    });

    return { nodes, edges };
}

export default function Scene({ children }: SceneProps) {
    const controlsRef = useRef(null);
    const { url, maxDepth, maxLeaf, strategy } = useBVHContext();
    const { showBVH, bvhVisibleDepth, showDelaunay, showNetwork } = useViewContext();
    const [data, setData] = useState<DSVParsedArray<object>>();

    /* Fetching .CSV data */
    useEffect(() => {
        let cancelled = false;

        d3.csv(url, d3.autoType)
            .then(res => (!cancelled && setData(res)))
            .catch(console.error);

        return () => { cancelled = true; };
    }, [url]);

    /* Parse d3 array into separate nodes & edges */
    const network = useMemo(() => (parseNetwork(data)), [data]);

    /* Create a delaunay triangulation based on the parsed set of network nodes */
    const delaunay = useMemo(() => d3.Delaunay.from(network.nodes, d => d.x, d => d.y), [network.nodes])

    /* Re-Instantiate BVH when nodes change FIXME - WARNING: all BVH state will be wiped whenever deps change */
    const bvh = useMemo(
        () => new BVH(network.nodes, maxDepth, maxLeaf, strategyFactories[strategy]()),
        [network, maxDepth, maxLeaf, strategy]
    );

    /* On BVH change: update viewport bounds */
    const view: { center: Vector2Like, scale: Vector2Like } = useMemo(() => {
        if (!bvh?.Compact?.[0])
            return { center: { x: 0, y: 0 }, scale: { x: 0, y: 0 } };

        return {
            center: bvh.Compact[0].bounds.Center,
            scale: bvh.Compact[0].bounds.Size
        };
    }, [bvh]);

    return (
        <div className="w-screen h-screen relative">
            <Canvas id="canvas-layer" className="absolute inset-0 z-[0] cursor-crosshair" gl={{ stencil: true }}
                     orthographic camera={{ position: [view.center.x, view.center.y, 100], near: 0.1, far: 1000, }} >
                <color attach="background" args={["#0f172a"]} />
                <NetworkGeometry network={network} triangles={delaunay.triangles} showDelaunay={showDelaunay} showNetwork={showNetwork} />
                <BvhRender bvh={bvh.Compact ?? []} depth={Math.min(bvhVisibleDepth, maxDepth)} leaf_size={maxLeaf} showBVH={showBVH} />
                <MapControls makeDefault enableRotate={false} screenSpacePanning ref={controlsRef} />
                <CameraAdjust center={view.center} scale={view.scale} controlsRef={controlsRef} />
                <CircleViewport radius={200} />
            </Canvas>
            <div id="ui-layer" className="w-screen h-screen absolute inset-0 z-50 pointer-events-none">
                {children}
            </div>
        </div>
    );
}
