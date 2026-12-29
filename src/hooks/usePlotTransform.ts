import { IDENTITY_ORIENTATION, type Orientation } from '@/lib/plotTransform';
import { usePlotStore } from '@/stores/PlotStore';

/** The orientation as it applies to the current plot type */
export const usePlotTransform = (): Orientation =>
    usePlotStore(s => s.plotType === 'sphere' ? IDENTITY_ORIENTATION : s.orientation);
