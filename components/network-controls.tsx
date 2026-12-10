"use client";

import { ReactNode } from "react";

import { useBVHContext } from "@/components/context/bvh-context";
import { useViewContext } from "@/components/context/view-context";
import { useSDFContext } from "@/components/context/sdf-context";
import Select from "@/components/ui/select";
import Slider from "@/components/ui/slider";
import Checkbox from "@/components/ui/checkbox";

const csv_items = [
    { label: "Default", value: "data/network_1.csv"      },
    { label: "Large",   value: "data/graph_lg_19_45.csv" },
    { label: "Medium",  value: "data/graph_md_7_47.csv"  },
    { label: "Small",   value: "data/graph_sm_9_58.csv"  },
    { label: "Lattice", value: "data/graph_lattice_22x22.csv"  },
]

const strategies = [
    { label: "Center",  value: "center" },
    { label: "Surface Area Heuristic", value: "SAH" },
]

const ControlsGroup = ({ title, children }: { title: string, children?: ReactNode }) => {
    return (
        <fieldset className="w-full px-2 pb-5 pt-2 rounded-2xl border" id={`${title}-card`} >
            <legend className="text-md font-semibold px-2">
                {title}
            </legend>
            <div className="flex flex-col justify-start gap-2 px-2">
                {children}
            </div>
        </fieldset>
    )
}

const NetworkControls = () => {
    const {
        url,      setURL,
        maxDepth, setMaxDepth,
        maxLeaf,  setMaxLeaf,
        strategy, setStrategy
    } = useBVHContext();
    const {
        showBVH,         setShowBVH,
        bvhVisibleDepth, setBvhVisibleDepth,
        showDelaunay,    setShowDelaunay,
        showNetwork,     setShowNetwork,
    } = useViewContext();
    const {
        epsilon, setEpsilon,
        maxSteps, setMaxSteps,
        viewport, setViewport,
    } = useSDFContext();

    return (
        <div className="pointer-events-auto mt-4 ml-4 max-w-xs rounded-3xl bg-black/70 text-white xl:max-w-sm">
            <div className="w-full flex flex-col justify-start gap-2 py-6 px-6" id='network-controls' >
                <h1 className="font-bold text-lg pl-4">Controls</h1>
                <ControlsGroup title="Network">
                    <Select id='network-select' label="Select Network" options={csv_items} value={url} onChange={setURL} />
                </ControlsGroup>
                <ControlsGroup title="BVH Build">
                    <Select id='strategy-select' label="Select Split Strategy"
                            options={strategies} value={strategy} onChange={setStrategy} />
                    <Slider id='depth-slider' label="Maximum Depth"
                            bounds={{min: 0, max: 10}} value={maxDepth} onChange={setMaxDepth} />
                    <Slider id='leaf-slider' label="Maximum Leaf Size"
                            bounds={{min: 1, max: 20}} value={maxLeaf} onChange={setMaxLeaf} />
                </ControlsGroup>
                <ControlsGroup title="View">
                    <Checkbox text="Show BVH" value={showBVH} onChange={setShowBVH} />
                    <Slider id="bvh-visible-depth-slider" label="BVH Visible Depth"
                            bounds={{ min: 0, max: maxDepth }} step={1}
                            value={Math.min(bvhVisibleDepth, maxDepth)} onChange={setBvhVisibleDepth} />
                    <Checkbox text="Show Delaunay Triangulation" value={showDelaunay} onChange={setShowDelaunay} />
                    <Checkbox text="Show Network" value={showNetwork} onChange={setShowNetwork} />
                </ControlsGroup>
                <ControlsGroup title="Intersections">
                    <Slider id="epsilon-slider" label="Threshold ε"
                            bounds={{ min: 0.001, max: 0.01 }} step={0.001} value={epsilon} onChange={setEpsilon} />
                    <Slider id="maxSteps-slider" label="Max Ray-March Steps"
                            bounds={{ min: 10, max: 100 }} step={10} value={maxSteps} onChange={setMaxSteps} />
                </ControlsGroup>
            </div>
        </div>
    );
}

export default NetworkControls;
