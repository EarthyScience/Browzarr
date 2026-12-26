import { IDENTITY_ORIENTATION, type Orientation } from '@/lib/plotTransform';
import { usePlotStore } from '@/stores/PlotStore';
import { usePlotTransformStore } from '@/stores/PlotTransformStore';

/** The orientation as it applies to the current plot type */
export const usePlotTransform = (): Orientation => {
    const plotType = usePlotStore(s => s.plotType);
    const orientation = usePlotTransformStore(s => s.orientation);
    return plotType === 'sphere' ? IDENTITY_ORIENTATION : orientation;
};
