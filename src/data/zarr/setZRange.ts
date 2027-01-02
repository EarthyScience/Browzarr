import { useAnalysisStore } from '@/stores/AnalysisStore';
import { useCacheStore } from '@/stores/CacheStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { useZarrStore } from '@/stores/ZarrStore';

// Changes the plotted z range. Reserve cache space before loading it.
export function setZRange(zIdx: number, range: [number, number]){
    useZarrStore.setState(s => ({ ndSlices: s.ndSlices.map((slice, i) => i === zIdx ? range : slice) }));
    useAnalysisStore.setState({ analysisMode: false, analysisDim: null });
}

// Make room for the whole range, as evicted chunks are plotted as zeros. 4 = Float16 * up to 2 variables
export function reserveCache(range: [number, number]){
    const { cache, maxSize, setMaxSize } = useCacheStore.getState();
    const [ySize, xSize] = useGlobalStore.getState().dataShape.slice(-2);
    setMaxSize(Math.max(maxSize, cache.totalSize + (range[1] - range[0]) * ySize * xSize * 4));
}
