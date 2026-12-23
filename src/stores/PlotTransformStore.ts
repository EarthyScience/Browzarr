import { create } from 'zustand';

type PlotTransformState = {
    rotateX: number; // quarter turns, 0-3
    rotateZ: number; // quarter turns, 0-3
    mirrorVertical: boolean;
    mirrorHorizontal: boolean;
    showTransformAxis: boolean;

    setRotateX: (rotateX: number) => void;
    setRotateZ: (rotateZ: number) => void;
    setMirrorVertical: (mirrorVertical: boolean) => void;
    setMirrorHorizontal: (mirrorHorizontal: boolean) => void;
    setShowTransformAxis: (showTransformAxis: boolean) => void;
};

export const usePlotTransformStore = create<PlotTransformState>((set) => ({
    rotateX: 0,
    rotateZ: 0,
    mirrorVertical: false,
    mirrorHorizontal: false,
    showTransformAxis: false,

    setRotateX: (rotateX) => set({ rotateX }),
    setRotateZ: (rotateZ) => set({ rotateZ }),
    setMirrorVertical: (mirrorVertical) => set({ mirrorVertical }),
    setMirrorHorizontal: (mirrorHorizontal) => set({ mirrorHorizontal }),
    setShowTransformAxis: (showTransformAxis) => set({ showTransformAxis }),
}));
