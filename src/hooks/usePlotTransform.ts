import { useShallow } from 'zustand/shallow';
import { flattenOrientation, IDENTITY_ORIENTATION, type Orientation } from '@/lib/plotTransform';
import { usePlotStore } from '@/stores/PlotStore';
import { usePlotTransformStore } from '@/stores/PlotTransformStore';

/** The orientation as it applies to the current plot type */
export const usePlotTransform = (): Orientation => {
    const plotType = usePlotStore(s => s.plotType);
    return usePlotTransformStore(useShallow(({ orientation }) => {
        if (plotType === 'sphere') return IDENTITY_ORIENTATION;
        return plotType === 'flat' ? flattenOrientation(orientation) : orientation;
    }));
};
