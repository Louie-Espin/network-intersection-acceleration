"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";

type SDFContextType = {
    epsilon: number;
    setEpsilon: Dispatch<SetStateAction<number>>;
    maxSteps: number;
    setMaxSteps: Dispatch<SetStateAction<number>>;
    viewport: string; // FIXME: possibly replace with a type, like split strategies?
    setViewport: Dispatch<SetStateAction<string>>;
};

const SDFContext = createContext<SDFContextType | null>(null);

export function SDFContextProvider({ children }: { children: ReactNode }) {
    const [epsilon, setEpsilon] = useState(0.001);
    const [maxSteps, setMaxSteps] = useState(100);
    const [viewport, setViewport] = useState<string>("circle");

    return (
        <SDFContext.Provider value={{
            epsilon, setEpsilon,
            maxSteps, setMaxSteps,
            viewport, setViewport,
        }}>
            {children}
        </SDFContext.Provider>
    );
}

export function useSDFContext() {
    const context = useContext(SDFContext);
    if (!context)
        throw new Error("useSDFContext must be used within SDFContextProvider");

    return context;
}
