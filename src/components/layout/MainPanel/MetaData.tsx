import { AttributesBadge } from "@/components/layout/MetaComponents/Helpers";
import { Button, Hider, Input, QuickTip } from "@/components/ui";
import { Field, Group, SwitchField } from "@/components/widgets/SettingFields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { SliderThumbs } from "@/components/widgets/SliderThumbs";
import { clearProjectionData } from '@/gpu/textures/ProjectionTexture';
import { useAnalysisStore } from '@/stores/AnalysisStore';
import { useCacheStore } from "@/stores/CacheStore";
import { useColormapStore } from '@/stores/ColormapStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { usePlotStore } from '@/stores/PlotStore';
import { useZarrStore } from '@/stores/ZarrStore';
import { AlertCircle, CheckCircle2, ChevronDown, ChevronRight } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { BsFillQuestionCircleFill } from "react-icons/bs";
import { useShallow } from 'zustand/shallow';
import { ArrayInfo, AxisSlider, SecondVariable, type DimSelection } from '../MetaComponents';
import { getCacheBase } from "@/lib/helpers";

const formatBytes = (bytes: number): string => {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
};

interface Dimfo {
  dimArrays: ArrayLike<number>[];
  dimNames: string[];
  dimUnits: (string | null)[];
}

const axisStyles = [
	{ name: 'z', color: 'text-blue-500' },
	{ name: 'y', color: 'text-green-500' },
	{ name: 'x', color: 'text-pink-500' }
];

type Props = {
  meta: {
    name?: string;
    shape?: number[];
    chunks?: number[];
    totalSize?: number;
    dtype?: string;
    long_name?: string;
    dimInfo?: Dimfo;
    [key: string]: unknown;
  };
  metadata?: Record<string, unknown>;
};

function useSizeData(
    meta: Record<string, any>,
    dims: DimSelection[],
    plotted: DimSelection[],
    cacheSize: number,
    isBivariate: boolean,
    variable2?: string,
){
    const initStore = useGlobalStore(s => s.initStore);
    const cache = useCacheStore(s => s.cache);
    const {coarsen, kernelSize, kernelDepth} = useZarrStore(useShallow(s => ({
        coarsen: s.coarsen, kernelSize: s.kernelSize, kernelDepth: s.kernelDepth
    })));
    const {maxTextureSize, max3DTextureSize} = usePlotStore(useShallow(s => ({
        maxTextureSize: s.maxTextureSize, max3DTextureSize: s.max3DTextureSize
    })));
    const dataShape = meta?.shape as number[] || [];
    const dtype = meta.totalSize ? Math.round(meta.totalSize/dataShape.reduce((a,b) => a * b, 1)) : 4;
	const sizes = plotted.map(dim => Math.abs(dim.stop + 1 - dim.start));
	const is2D = sizes.length === 2;
	const texDepths = sizes.map(size => Math.ceil(size / (is2D ? maxTextureSize : max3DTextureSize)));
	const texCount = texDepths.reduce((a, b) => a * b, 1);
	let elementCount = sizes.reduce((a, b) => a * b, 1);
	if (coarsen) elementCount = Math.round(elementCount / kernelSize ** 2 / (is2D ? 1 : kernelDepth));
	const currentSize = elementCount * dtype * (isBivariate ? 2 : 1);
	const tooBig = texCount > 12;
	const cachedSize = currentSize * 2 / dtype;

    const smallCache = cachedSize > cacheSize;
    const cachedChunks = useMemo(() => {
        const axisIndices = plotted.map(dim => dim.dataDim);
        const pendingMapping = {
            x: axisIndices.at(-1) as number,
            y: axisIndices.at(-2) as number,
            z: axisIndices.at(-3) as number
        };
        const pendingSlices: [number, number][] = [];
        dims.forEach(dim => { pendingSlices[dim.dataDim] = [dim.start, dim.stop + 1] });
        const cacheBase = getCacheBase(undefined, meta.name, pendingMapping, pendingSlices);
        const variable2Base = variable2 ? getCacheBase(undefined, variable2, pendingMapping, pendingSlices) : null;
        let newCachedChunks: string | null = null;
        if (meta && meta.chunks && meta.shape) {
            const chunks = meta.chunks;
            const slices: Record<string, number>[] = Array.from({length: 3}).map(() => ({start: 0, end: 1}))
			plotted.forEach(({ dataDim, start, stop }, plotDim) => {
				slices[plotDim] = {
					start: Math.floor(start / chunks[dataDim]),
					end: Math.ceil(stop / chunks[dataDim])
				}
			})
            const [zDim, yDim, xDim] = slices;
            let accum = 0;
            let total = 0;
            for (let z = zDim.start; z < zDim.end; z++) {
                for (let y = yDim.start; y < yDim.end; y++) {
                    for (let x = xDim.start; x < xDim.end; x++) {
                        total++;
                        if (isBivariate)total++;
                        const suffix = `_chunk_z${z}_y${y}_x${x}`;
                        if (cache.get(cacheBase + suffix)?.complete) accum++;
                        if (variable2Base && cache.get(variable2Base + suffix)?.complete) accum++
                    }
                }
            }
            if (total > 0 && accum > 0)  newCachedChunks = `${accum}/${total}`;
        }
        return newCachedChunks;
      }, [meta, cache, initStore, dims, plotted, isBivariate, variable2]);
    
    return {
        currentSize,
        cachedSize,
        texCount,
        tooBig,
        cachedChunks,
        smallCache,
        texDepths
    }
}

function MetaInfo({
	sizeData,
	meta,
	cacheSize,
	setCacheSize
}: {
	sizeData: ReturnType<typeof useSizeData>;
	meta: Record<string, any>;
	cacheSize: number;
	setCacheSize: React.Dispatch<React.SetStateAction<number>>;
}) {
	const { tooBig, cachedSize, cachedChunks, currentSize, texCount, smallCache } = sizeData;
    const maxSize = useCacheStore(s => s.maxSize);
    const compress = useZarrStore(s => s.compress);
    return(
        <div className="flex flex-col gap-2">
        {/* Size info badge */}
        <div className="flex items-center gap-2 text-xs bg-background border px-2 py-1 rounded-md shadow-sm w-fit">
            <span className="text-muted-foreground">Raw:</span> <span className="font-medium">{formatBytes(currentSize)}</span>
            <span className="text-muted-foreground/50">|</span>
            <span className="text-muted-foreground">Stored:</span> <span className="font-medium">{compress ? "<" : ""}{formatBytes(cachedSize)}</span>
        </div>
        <ArrayInfo dataShape={meta?.shape} chunkShape={meta?.chunks}/>
        {/* Messages */}
        <div className="flex flex-col gap-1 text-xs">
            {tooBig && (
            <span className="font-medium text-destructive">
                Too many textures ({texCount}/12). Won&apos;t fit.
            </span>
            )}
            {cachedChunks && (
            <span className="font-medium text-muted-foreground">
                {`${cachedChunks} chunks already cached`}
            </span>
            )}
        </div>

        {/* Cache expand UI if needed */}
        {currentSize > maxSize && (
            <Alert variant={smallCache ? "destructive" : "default"} className="mt-2 w-full border-0">
            {smallCache ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
            <AlertTitle>
                {smallCache ? "Selection won't fit in Cache" : "Data Will Fit"}
            </AlertTitle>
            <AlertDescription className="w-full min-w-0">
                <div className="flex flex-col gap-3 mt-1 w-full min-w-0">
                <span className="leading-none text-muted-foreground break-words">Decrease selection or expand cache size</span>
                <div className="flex items-center gap-4 w-full min-w-0">
                    <SliderThumbs
                    id="newCache-size"
                    min={200}
                    max={1200}
                    value={[cacheSize / (1024 * 1024)]}
                    step={10}
                    onValueChange={(e) => setCacheSize(e[0] * (1024 * 1024))}
                    className="flex-1 min-w-0"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                    <Input
                        className="w-[70px] h-[28px] text-xs no-spinner"
                        type="number"
                        min={200}
                        step={20}
                        value={cacheSize / (1024 * 1024)}
                        onChange={(e) => setCacheSize(parseInt(e.target.value) * (1024 * 1024))}
                    />
                    <span className="text-xs font-semibold">MB</span>
                    <QuickTip message='Increasing this too far can cause crashes. Mobile users beware'>
                        <BsFillQuestionCircleFill className="ml-1 text-muted-foreground hover:text-foreground transition-colors cursor-help" />
                        </QuickTip>
                    </div>
                </div>
                </div>
            </AlertDescription>
            </Alert>
        )}
        </div>
    )
}

export const MetaData = ({ meta, metadata }: Props) => {
    // --- STATES --- //
    const { dimArrays, dimNames, dimUnits } = useMemo(() => ({
        dimArrays: (meta?.dimInfo?.dimArrays ?? []).map((a) => Array.from(a)),
        dimNames: meta?.dimInfo?.dimNames ?? [],
        dimUnits: (meta?.dimInfo?.dimUnits ?? []).map((u) => u ?? ''),
    }), [meta?.dimInfo]);
    const dataShape = meta?.shape || [];
    const dataLength = dataShape.length;
    const { initStore, variable2, bivariate, setDimArrays, setDimNames, setDimUnits, setVariable, setTextureArrayDepths, } = useGlobalStore(useShallow(s => ({
        initStore: s.initStore, variable2: s.variable2, bivariate: s.bivariate, setDimArrays: s.setDimArrays, setDimNames: s.setDimNames, 
        setDimUnits: s.setDimUnits, setVariable: s.setVariable, setTextureArrayDepths: s.setTextureArrayDepths
    })));
    const { maxSize, setMaxSize } = useCacheStore(useShallow(s => ({
        maxSize: s.maxSize, setMaxSize: s.setMaxSize
    })))
    const {  compress, coarsen, kernelSize, kernelDepth,
        setCompress, setCoarsen, setKernelSize, setKernelDepth, ReFetch } = useZarrStore(
    useShallow(s => ({
        compress: s.compress, coarsen: s.coarsen, kernelSize: s.kernelSize, kernelDepth: s.kernelDepth,
        setCompress: s.setCompress, setCoarsen: s.setCoarsen, setKernelSize: s.setKernelSize, setKernelDepth: s.setKernelDepth,
        ReFetch: s.ReFetch
    })))
    // --- States --- //
    const [cacheSize, setCacheSize] = useState(maxSize);
    const [isBivariate, setIsBivariate] = useState(() => {
        // Global bivariate describes the current plot, so only carry it over if this store is the plotted one
        const { plottedStore } = usePlotStore.getState();
        return bivariate && (!plottedStore || plottedStore === initStore);
    });
    // --- Reset States --- //
    useEffect(()=>{
        const { plottedStore } = usePlotStore.getState();
        if (!plottedStore || plottedStore === initStore) return;
        setIsBivariate(false)
        useGlobalStore.setState({variable2: undefined})
    },[])
    // --- Coarsen Values --- //
    const [displaySpat, setDisplaySpat] = useState(String(Math.floor(kernelSize / 2)));
    const [displayDepth, setDisplayDepth] = useState(String(Math.floor(kernelDepth / 2)));
	const [dims, setDims] = useState<DimSelection[]>(() => {
        const { ndSlices: storedSlices, axisMapping } = useZarrStore.getState();
        // Links can give a collapsed dim as a plain index instead of a range
        const ndSlices = (storedSlices as (number | [number, number])[]).map((slice): [number, number] => typeof slice === "number" ? [slice, slice + 1] : slice);
		const axisDims = [axisMapping.z, axisMapping.y, axisMapping.x].filter(dataDim => dataDim >= 0);
		if (useGlobalStore.getState().variable === meta.name && ndSlices.length === dimArrays.length) return [
			...dimArrays.flatMap((_, dataDim) => axisDims.includes(dataDim) ? [] : [{ dataDim, start: ndSlices[dataDim][0], stop: ndSlices[dataDim][0], plotted: false }]),
			...axisDims.map(dataDim => ({ dataDim, start: ndSlices[dataDim][0], stop: (ndSlices[dataDim][1] ?? dimArrays[dataDim].length) - 1, plotted: true }))
		];
		return dimArrays.map((array, dataDim) => {
			const isPlotted = dataDim >= dimArrays.length - 3;
			return { dataDim, start: 0, stop: isPlotted ? array.length - 1 : 0, plotted: isPlotted };
		});
	});
	const plotted = useMemo(() => dims.filter(dim => dim.plotted), [dims]);
	const updateDim = (slot: number, patch: Partial<DimSelection>) => setDims(prev => prev.map((dim, index) => {
		if (index === slot) return { ...dim, ...patch };
		if (patch.dataDim === undefined || dim.dataDim !== patch.dataDim) return dim;
		const { dataDim } = prev[slot];
		return { ...dim, dataDim, start: 0, stop: dim.plotted ? dimArrays[dataDim].length - 1 : 0 };
	}));
	const sizeData = useSizeData(meta, dims, plotted, cacheSize, isBivariate, variable2);
	const [collapsedOpen, setCollapsedOpen] = useState(false)
	const collapsedCount = dims.length - plotted.length;
	const axes = axisStyles.slice(plotted.length === 3 ? 0 : 1);
	const sliders = (isPlotted: boolean) => {
		const group = dims.flatMap((dim, slot) => dim.plotted === isPlotted ? [{ dim, slot }] : []);
		const canShrink = isPlotted ? plotted.length === 3 : plotted.length < 3;
		return group.map(({ dim, slot }, index) => (
			<AxisSlider
				key={slot}
				dim={dim}
				axis={isPlotted ? axes[index] : undefined}
				removable={canShrink && index === group.length - 1}
				dimNames={dimNames}
				dimArrays={dimArrays}
				dimUnits={dimUnits}
				onChange={patch => updateDim(slot, patch)}
			/>
		));
	};

    // --- PLOT FUNCTION --- //
    function handlePlot(){
        setDimArrays(dimArrays);
        setDimNames(dimNames);
        setDimUnits(dimUnits);
		const ndSlices: [number, number][] = Array.from({length: dataLength})
		dims.forEach(dim => { ndSlices[dim.dataDim] = [dim.start, dim.stop + 1] })
		const axisIdices = plotted.map(dim => dim.dataDim)
        const axisMapping = {
            x: axisIdices.at(-1) as number, 
            y: axisIdices.at(-2) as number,
            z: axisIdices.at(-3) as number
        }
        // --- (Re)set States --- //
        useZarrStore.setState({ndSlices, axisMapping})
        useGlobalStore.setState({bivariate:isBivariate})
        useColormapStore.setState({bivariateSelection: 0})
        useAnalysisStore.setState({ analysisMode: false, analysisDim: null });
        const {texDepths} = sizeData;
        setTextureArrayDepths(texDepths.length === 3 ? texDepths : [1, ...texDepths]);
        setMaxSize(cacheSize);
        setVariable(meta.name || '');
        usePlotStore.setState({ plottedStore: initStore });
        clearProjectionData();
        ReFetch();
    }

    return (
        <div className="flex flex-col gap-2 min-w-0">
            <div className="flex flex-col gap-4 min-w-0">
                <div className="flex flex-col gap-3 w-full min-w-0">
                    <div className="flex items-center gap-2">
                        <b className="text-base">{`${meta.long_name ?? meta.name ?? ''} `}</b>
						<AttributesBadge metadata={metadata} />
                    </div>
                    <SecondVariable variable={meta.name || ''} dataShape={dataShape} isBivariate={isBivariate} setIsBivariate={setIsBivariate}/>
                    <div className="grid grid-cols-2 items-center gap-x-4">
                        <SwitchField
                            id="compress-data"
                            label="Compress"
                            help="Compress data to preserve memory at the expense of slightly longer load times"
                            checked={compress}
                            onChange={setCompress}
                        />
                        <SwitchField id="coarsen" label="Coarsen" checked={coarsen} onChange={setCoarsen} />
                    </div>
                    <Hider show={coarsen}>
                        <Group>
                            {dataShape.length >= 3 &&
                                <Field label="Temporal (2n)" htmlFor="coarsen-depth">
                                    <Input
                                        id="coarsen-depth"
                                        type='number'
                                        min='0'
                                        step={1}
                                        value={displayDepth}
                                        className="h-7"
                                        onChange={(e) => {
                                            setDisplayDepth(e.target.value);
                                            setKernelDepth(Math.max(1, 2 * parseInt(e.target.value)));
                                        }}
                                    />
                                </Field>
                            }
                            <Field label="Spatial (2n)" htmlFor="coarsen-size">
                                <Input
                                    id="coarsen-size"
                                    type='number'
                                    min='0'
                                    step={1}
                                    value={displaySpat}
                                    className="h-7"
                                    onChange={(e) => {
                                        setDisplaySpat(e.target.value);
                                        setKernelSize(Math.max(1, 2 * parseInt(e.target.value)));
                                    }}
                                />
                            </Field>
                        </Group>
                    </Hider>
					<MetaInfo sizeData={sizeData} meta={meta} cacheSize={cacheSize} setCacheSize={setCacheSize} />
                    <Button
                        disabled={sizeData.smallCache}
                        variant={'pink'}
                        className="w-full cursor-pointer shadow-sm"
                        onClick={handlePlot}
                    >
                        Plot
                    </Button>
                </div>
            </div>
            <span className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Active Dimensions</span>
			<div className='grid gap-2'>{sliders(true)}</div>
            <div className="mt-6 mb-2" style={{display: collapsedCount ? '' : 'none'}}>
                <button
                onClick={() => setCollapsedOpen((o) => !o)}
                className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                    {collapsedOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    Collapsed Dimensions
                <span className="ml-1 text-muted-foreground/60 text-xs font-normal bg-muted px-1.5 py-0.5 rounded-full">{collapsedCount}</span>
                </button>
                <Hider show={collapsedOpen} className='ml-4'>
                    <div className='grid gap-2'>{sliders(false)}</div>

                </Hider>
            </div>
        </div>
    )
}
