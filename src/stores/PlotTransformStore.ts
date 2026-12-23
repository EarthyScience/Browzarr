import { create } from 'zustand';

export type PlotTransform = {
    rotateX: number; // Quarter turns. Unbounded so the icons keep spinning the same way
    rotateZ: number;
    mirrorX: boolean; // Mirrors act along the displayed axes, after rotation
    mirrorY: boolean;
    mirrorZ: boolean;
};

type PlotTransformState = PlotTransform & {
    showTransformAxis: boolean;

    setRotateX: (rotateX: number) => void;
    setRotateZ: (rotateZ: number) => void;
    setMirrorX: (mirrorX: boolean) => void;
    setMirrorY: (mirrorY: boolean) => void;
    setMirrorZ: (mirrorZ: boolean) => void;
    setShowTransformAxis: (showTransformAxis: boolean) => void;
    resetTransforms: () => void;
};

export const IDENTITY_TRANSFORM: PlotTransform = {
    rotateX: 0,
    rotateZ: 0,
    mirrorX: false,
    mirrorY: false,
    mirrorZ: false,
};

export const usePlotTransformStore = create<PlotTransformState>((set) => ({
    ...IDENTITY_TRANSFORM,
    showTransformAxis: false,

    setRotateX: (rotateX) => set({ rotateX }),
    setRotateZ: (rotateZ) => set({ rotateZ }),
    setMirrorX: (mirrorX) => set({ mirrorX }),
    setMirrorY: (mirrorY) => set({ mirrorY }),
    setMirrorZ: (mirrorZ) => set({ mirrorZ }),
    setShowTransformAxis: (showTransformAxis) => set({ showTransformAxis }),
    resetTransforms: () => set(IDENTITY_TRANSFORM),
}));
