import { useMemo, useEffect } from "react"
import { PlaneGeometry, EdgesGeometry, Color, Vector2, DoubleSide } from "three";
import * as THREE from "three"

import { NodeBVH } from "@/library/bvh/BVH";

type BvhRenderProps = {
    bvh: NodeBVH[]
    depth: number
    leaf_size: number
    showBVH?: boolean
}

type PaneBVHProps = {
    position: Vector2
    scale: Vector2
    depth: number
    filled: boolean
}

/* Represents a single node on the BVH as a colored pane */
const PaneBVH = ({ position, scale, depth, filled }: PaneBVHProps) => {
    /* Color hue based on node's depth */
    const color = useMemo(
        () => new Color().setHSL((depth / 6.0) % 1.0, 1.0, 0.5),
        [depth]
    );

    /* Memoized geometry based on the [width, height] of the node's bounds */
    const { geometry, width, height } = useMemo(() => {
        const plane = new PlaneGeometry(...scale);
        const edges = new EdgesGeometry(plane);
        plane.dispose();

        const lines = new THREE.LineSegments(edges);
        lines.computeLineDistances();

        return { geometry: edges, width: scale.x, height: scale.y };
    }, [scale]);

    /* Clean up on geometry change or unmount */
    useEffect(() => { return () => geometry.dispose() }, [geometry]);

    return (
        <group>
            <lineSegments geometry={geometry} position={[position.x, position.y, 0.0]}>
                <lineDashedMaterial color={color} transparent={true} opacity={0.5} depthWrite={false}
                                    dashSize={0.01} gapSize={0.05} />
            </lineSegments>
            { filled && (
                <mesh position={[position.x, position.y, 0.0]}>
                    <planeGeometry args={[width, height]}/>
                    <meshBasicMaterial color={color} transparent={true} opacity={.5}
                                       side={DoubleSide} depthWrite={false} />
                </mesh>
            )}
        </group>
    )
}

const BvhRender = ({ bvh, depth, leaf_size, showBVH = true }: BvhRenderProps) => {

    console.log('BVH:', bvh);

    if (!bvh || !bvh.length) return null;
    return (
        <group visible={showBVH}>
            {bvh.map((bv, i) => (bv.depth <= depth) && (
                <PaneBVH key={i} position={bv.bounds.Center} scale={bv.bounds.Size} depth={bv.depth}
                         filled={bv.depth == depth || bv.nodes.length <= leaf_size} />
            ))}
        </group>
    );
}

export default BvhRender;
