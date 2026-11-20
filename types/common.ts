type NetworkNode = {
    id: string,
    group: string,
    x: number,
    y: number
};

type Edge = {
    source: string,
    target: string
};

type Network = {
    nodes: NetworkNode[],
    edges: Edge[]
};

/** Supported BVH split strategies, shared by construction and UI state. */
export type SplitStrategies = "center" | "SAH";

