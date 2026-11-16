"use client"

import { useLayoutEffect, RefObject, ComponentRef } from "react";
import { Vector2Like } from "three";
import { useThree, RootState } from "@react-three/fiber";
import { MapControls } from "@react-three/drei";

type CameraControllerProps = {
    center: Vector2Like,
    scale: Vector2Like,
    controlsRef: RefObject<ComponentRef<typeof MapControls> | null>,
}

/* Adjusts camera on-change of the scene's bounds */
function CameraAdjust({ center, scale, controlsRef }: CameraControllerProps) {
    const get = useThree((state: RootState) => state.get);
    const canvasX: number = useThree((state: RootState) => state.size.width);
    const canvasY: number = useThree((state: RootState) => state.size.height);

    useLayoutEffect(() => {
        const controls = controlsRef.current;

        if (!controls || !center || !scale || canvasX === 0 || canvasY === 0)
            return;

        const { camera, invalidate } = get();

        // Move camera & MapControls target to the bounds center
        camera.position.set(center.x, center.y, 100);
        controls.target.set(center.x, center.y, 0);

        // Fit scene bounds inside the viewport
        const padding = 1.1;
        const sceneWidth = Math.max(scale.x * padding, 0.001);
        const sceneHeight = Math.max(scale.y * padding, 0.001);

        camera.zoom = Math.min((canvasX / sceneWidth), (canvasY / sceneHeight));

        camera.updateProjectionMatrix();
        controls.update();
        invalidate();
    }, [get, controlsRef, center, scale, canvasX, canvasY]);

    return null;
}

export default CameraAdjust;