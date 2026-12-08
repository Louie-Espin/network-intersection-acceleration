import { csvParse } from "d3";
import { Delaunay } from "d3-delaunay";
import { Edge, type EdgeData } from "./edge";

type NetworkEdge = Edge & { readonly id: number };
type NetworkNode = { id: string, group: string, x: number, y: number, incidentEdges: NetworkEdge[] };
type Network = { nodes: NetworkNode[], edges: NetworkEdge[] };

/**
 * Builds a Network of separate node-edge declarations from a list of Edges
 * @param rows
 */
function buildNetwork(rows: readonly EdgeData[]): Network {
    const edges = rows
        .filter(({ x1, y1, x2, y2 }) => [x1, y1, x2, y2].every(Number.isFinite))
        .map((row, id) => Object.assign(new Edge(row), { id }));
    const nodes = new Map<string, NetworkNode>();

    // Prefer source metadata for nodes that appear in both columns.
    for (const edge of edges) {
        if (!nodes.has(edge.source))
            nodes.set(edge.source, { id: edge.source, group: edge.source_group, x: edge.x1, y: edge.y1, incidentEdges: [] });
    }
    for (const edge of edges) {
        if (!nodes.has(edge.target))
            nodes.set(edge.target, { id: edge.target, group: edge.target_group, x: edge.x2, y: edge.y2, incidentEdges: [] });
    }

    /* for each node, create a set of all its incident edges */
    for (const edge of edges) {
        const source = nodes.get(edge.source)!;
        const target = nodes.get(edge.target)!;
        // The BVH can prune an edge by its endpoints only when they match the indexed node positions. FIXME maybe not useful check?
        if (source !== target && edge.origin.equals(source) && edge.end.equals(target)) {
            source.incidentEdges.push(edge);
            target.incidentEdges.push(edge);
        }
    }
    return { nodes: [...nodes.values()], edges };
}

/**
 * Parses a comma-separated csv string using d3's `csvParse`
 * @param csv
 */
function parseNetwork(csv: string): Network {
    return buildNetwork(csvParse(csv, row => ({
        source: row.source,
        target: row.target,
        source_group: row.source_group,
        target_group: row.target_group,
        x1: Number(row.x1), y1: Number(row.y1),
        x2: Number(row.x2), y2: Number(row.y2),
    })));
}

/**
 * Creates a triangle mesh out of the network nodes using `d3-delaunay`
 * @param nodes
 */
function delaunayNetwork(nodes: readonly NetworkNode[]): Uint32Array {
    return Delaunay.from(nodes, n => n.x, n => n.y).triangles;
}

export { parseNetwork, delaunayNetwork }
export type { Network, NetworkEdge, NetworkNode }
