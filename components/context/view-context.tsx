"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";

type ViewContextType = {
    showBVH: boolean;
    setShowBVH: Dispatch<SetStateAction<boolean>>;
    bvhVisibleDepth: number;
    setBvhVisibleDepth: Dispatch<SetStateAction<number>>;
    showDelaunay: boolean;
    setShowDelaunay: Dispatch<SetStateAction<boolean>>;
    showNetwork: boolean;
    setShowNetwork: Dispatch<SetStateAction<boolean>>;
};

const ViewContext = createContext<ViewContextType | null>(null);

export function ViewContextProvider({ children }: { children: ReactNode }) {
    const [showBVH, setShowBVH] = useState(false);
    const [bvhVisibleDepth, setBvhVisibleDepth] = useState(7);
    const [showDelaunay, setShowDelaunay] = useState(false);
    const [showNetwork, setShowNetwork] = useState(true);

    return (
        <ViewContext.Provider value={{
            showBVH, setShowBVH,
            bvhVisibleDepth, setBvhVisibleDepth,
            showDelaunay, setShowDelaunay,
            showNetwork, setShowNetwork,
        }}>
            {children}
        </ViewContext.Provider>
    );
}

export function useViewContext() {
    const context = useContext(ViewContext);
    if (!context)
        throw new Error("useViewContext must be used within ViewContextProvider");

    return context;
}
