import { create } from 'zustand';
import { IDENTITY_ORIENTATION, type Orientation } from '@/lib/plotTransform';

type PlotTransformState = {
    orientation: Orientation;
    showTransformAxis: boolean;

    setOrientation: (orientation: Orientation) => void;
    setShowTransformAxis: (showTransformAxis: boolean) => void;
    resetTransforms: () => void;
};

export const usePlotTransformStore = create<PlotTransformState>((set) => ({
    orientation: IDENTITY_ORIENTATION,
    showTransformAxis: false,

    setOrientation: (orientation) => set({ orientation }),
    setShowTransformAxis: (showTransformAxis) => set({ showTransformAxis }),
    resetTransforms: () => set({ orientation: IDENTITY_ORIENTATION }),
}));
