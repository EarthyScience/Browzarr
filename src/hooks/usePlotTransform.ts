import { useShallow } from 'zustand/shallow';
import { usePlotStore } from '@/stores/PlotStore';
import { IDENTITY_TRANSFORM, usePlotTransformStore, type PlotTransform } from '@/stores/PlotTransformStore';

/** The transform as it applies to the current plot type */
export const usePlotTransform = (): PlotTransform => {
    const plotType = usePlotStore(s => s.plotType);
    return usePlotTransformStore(useShallow(({ rotateX, rotateZ, mirrorX, mirrorY, mirrorZ }): PlotTransform => {
        if (plotType === 'sphere') return IDENTITY_TRANSFORM;
        // A flat plot can only be transformed within its own plane
        if (plotType === 'flat') return { ...IDENTITY_TRANSFORM, rotateZ, mirrorX, mirrorY };
        return { rotateX, rotateZ, mirrorX, mirrorY, mirrorZ };
    }));
};
