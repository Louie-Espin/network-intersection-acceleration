import { useMemo } from "react";
import { BufferAttribute, BufferGeometry, DoubleSide } from "three";

type NetworkGeometryProps = {
    network: Network;
    triangles: Uint32Array<ArrayBufferLike>;
    showDelaunay?: boolean;
    showNetwork?: boolean;
}

export default function NetworkGeometry({ network, triangles, showDelaunay = true, showNetwork = true }: NetworkGeometryProps) {
    const { nodes, edges } = network;

    const { pointPositions, linePositions } = useMemo(() => {
        if (!nodes || !edges)
            return { pointPositions: new Float32Array(0), linePositions: new Float32Array(0) };

        /* buffers of coordinate positions that will be read by the GPU */
        const pointPositions: Float32Array<ArrayBuffer> = new Float32Array(nodes.length * 3) ?? [];
        const linePositions: Float32Array<ArrayBuffer> = new Float32Array(edges.length * 6) ?? [];

        /* allows for indexing later FIXME: just do this when you parse the network? */
        const nodeLookup: Map<string, NetworkNode> = new Map(nodes.map((n: NetworkNode) => [n.id, n]));

        /* flatten [x,y,z] coordinates of each node into a sequential buffer */
        nodes.forEach((node, i) => {
            pointPositions[i * 3] = node.x;
            pointPositions[i * 3 + 1] = node.y;
            pointPositions[i * 3 + 2] = 0;
        });

        /* flatten [x,y,z] coordinates of each edge direction into a sequential buffer */
        edges.forEach((edge, i) => {
            const source = nodeLookup.get(edge.source)!;
            const target = nodeLookup.get(edge.target)!;
            linePositions.set([source.x, source.y, 0, target.x, target.y, 0,], i * 6);
        });

        return { pointPositions, linePositions };
    }, [nodes, edges]);

    /* Create geometry based on the provided delaunay triangulation and the flattened set of network nodes */
    const geometry = useMemo(() => {
        if (!pointPositions.length || !triangles.length)
            return new BufferGeometry();

        const geom = new BufferGeometry();
        geom.setAttribute('position', new BufferAttribute(pointPositions, 3));
        geom.setIndex(new BufferAttribute(triangles, 1));
        geom.computeVertexNormals();

        return geom;
    }, [triangles, pointPositions]);

    /* Render the network as a group of points & line segments */
    return (
        <>
            <mesh geometry={geometry} visible={showDelaunay}>
                <meshBasicMaterial color="#00aaff" wireframe side={DoubleSide} />
            </mesh>
            <group visible={showNetwork}>
                <lineSegments>
                    <bufferGeometry>
                        <bufferAttribute attach="attributes-position" args={[linePositions, 3]} />
                    </bufferGeometry>
                    <lineBasicMaterial color="#64748b" transparent={true} opacity={0.5} />
                </lineSegments>
                <points>
                    <bufferGeometry>
                        <bufferAttribute attach="attributes-position" args={[pointPositions, 3]} />
                    </bufferGeometry>
                    <pointsMaterial color="#38bdf8" size={4} sizeAttenuation={false} />
                </points>
            </group>
        </>
    );
}
