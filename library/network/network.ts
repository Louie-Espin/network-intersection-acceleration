import {csvParse, DSVParsedArray} from "d3";
import { Delaunay } from "d3-delaunay";
import { Edge, type EdgeData } from "./edge";

export type NetworkNode = {
    id: string;
    group: string;
    x: number;
    y: number;
};

export type Network = {
    nodes: NetworkNode[];
    edges: Edge[];
};

export function buildNetwork(rows: readonly EdgeData[]): Network {
    const edges = rows
        .filter(({ x1, y1, x2, y2 }) => [x1, y1, x2, y2].every(Number.isFinite))
        .map(row => new Edge(row));
    const nodes = new Map<string, NetworkNode>();

    // Prefer source metadata for nodes that appear in both columns.
    for (const edge of edges) {
        if (!nodes.has(edge.source))
            nodes.set(edge.source, { id: edge.source, group: edge.source_group, x: edge.x1, y: edge.y1 });
    }
    for (const edge of edges) {
        if (!nodes.has(edge.target))
            nodes.set(edge.target, { id: edge.target, group: edge.target_group, x: edge.x2, y: edge.y2 });
    }
    return { nodes: [...nodes.values()], edges };
}

export function parseNetworkCsv(csv: string): Network {
    return buildNetwork(csvParse(csv, row => ({
        source: row.source,
        target: row.target,
        source_group: row.source_group,
        target_group: row.target_group,
        x1: Number(row.x1),
        y1: Number(row.y1),
        x2: Number(row.x2),
        y2: Number(row.y2),
    })));
}

export function triangulateNetwork(nodes: readonly NetworkNode[]): Uint32Array {
    return Delaunay.from(nodes, node => node.x, node => node.y).triangles;
}
