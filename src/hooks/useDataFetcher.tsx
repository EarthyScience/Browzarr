import { useState, useEffect } from 'react';
import * as THREE from 'three';
import { useGlobalStore } from '@/stores/GlobalStore';
import { usePlotStore } from '@/stores/PlotStore';
import { useZarrStore } from '@/stores/ZarrStore';
import { useShallow } from 'zustand/shallow';
import { GetDimInfo } from '@/lib/helpers';
import { GetAttributes } from '@/data/zarr/ZarrLoaderLRU';
import { GetArray } from '@/data/zarr/GetArray';
import { setZRange } from '@/data/zarr/setZRange';
import { handleIrregularGrid, reproject } from '@/gpu/textures/ProjectionTexture';
import { parseExtent } from '@/data/geo/parseExtent';
import { createDataTexture } from '@/gpu/textures/TextureMakers';
import { useAnalysisStore } from '@/stores/AnalysisStore';
import { getRasterData } from '@/data/zarr/GTGetters';
import { useErrorStore } from '@/stores/ErrorStore';

const yieldToPaint = () => new Promise<void>(r => requestAnimationFrame(() => setTimeout(r, 0)));


export const useDataFetcher = () => {
    const { variable, bivariate, variable2, mainTextures, setUnits, setIsFlat, setUseF16Textures, setValueScales,
    setShape, setDataShape, setFlipY, setMainTextures, setMetadata, setPlotOn, setStatus, setScalingFactors} = useGlobalStore(
    useShallow(s => ({
        variable: s.variable, bivariate: s.bivariate, variable2: s.variable2, mainTextures: s.mainTextures,
        setUnits: s.setUnits, setIsFlat: s.setIsFlat, setUseF16Textures: s.setUseF16Textures, setValueScales: s.setValueScales,
        setShape: s.setShape, setDataShape: s.setDataShape, setFlipY: s.setFlipY, setMainTextures: s.setMainTextures,
        setMetadata: s.setMetadata, setPlotOn: s.setPlotOn, setStatus: s.setStatus, setScalingFactors: s.setScalingFactors
    })))
    const {plotType, preProject, setPlotType} = usePlotStore(useShallow(s => ({
        plotType: s.plotType, preProject: s.preProject, setPlotType: s.setPlotType
    })))
    const {reFetch, useGT} = useZarrStore(useShallow(s => ({
        reFetch: s.reFetch, useGT: s.useGT
    })))

    //---- Local State ----//
    const [show, setShow] = useState<boolean>(false);
    const [stableMetadata, setStableMetadata] = useState<Record<string, any>>({});
    const arrayGetter = useGT ? getRasterData : GetArray
    useEffect(() => {
        if (variable) {
            const { pendingChunk, currentChunks, arraySize } = useZarrStore.getState();
            const { initStore, strides, dataShape, shape, valueScales: previousScales } = useGlobalStore.getState();
            const {nativeCRS: urlNativeCRS, destCRS: urlDestCRS} = usePlotStore.getState();
            let active = true;
            const fail = (error: unknown) => {
                if (!active) return;
                active = false;
                if (pendingChunk) {
                    useZarrStore.setState({ pendingChunk: null, currentChunks, arraySize });
                    useGlobalStore.setState({ strides, dataShape, shape, valueScales: previousScales });
                }
                setStatus(null);
                useErrorStore.getState().setCustomError(`Failed to load data: ${error instanceof Error ? error.message : error}`);
            };
            // Extending the z range keeps the current plot up. Anything else wipes it.
            if (!pendingChunk) {
                setShow(false);
                setUseF16Textures(false);
                usePlotStore.setState({nativeCRS:undefined, destCRS:undefined})
                useGlobalStore.setState({remapTexture: undefined, remapBorders:undefined, isReprojected: false, transects:{}, dimCoords:{}})
                // The mainTextures effect disposes the previous set after replacement.
                if (mainTextures) setMainTextures(undefined);
            }
            try {
                //---- Main Fetch ----//
                const scalingFactors: number[] = [];
                const promises: Promise<any>[] = [];
                const valueScales: {minVal: number, maxVal:number}[] = []
                if ( bivariate ) promises.push(arrayGetter(variable2).then(
                    result => {
                        scalingFactors[1] = result.scalingFactor?? 0;
                        valueScales[1] = result.valueScale
                    }

                ));
                promises.push(arrayGetter().then((result) => {
                    if (!active) return;
                    setDataShape(result.shape);
                    const shape = result.shape.filter((val) => val != 1);
                    const activeIndices = result.indices.filter((_, idx) => result.shape[idx] != 1);
                    useGlobalStore.getState().setActiveIndices(activeIndices);
                    // Create textures and store valuescales
                    scalingFactors[0] = result.scalingFactor?? 0;
                    valueScales[0] = result.valueScale;
                    useAnalysisStore.setState({originalScalingFactor: result.scalingFactor})
                    const shapeLength = shape.length;
                    if (shapeLength === 2) {
                        setIsFlat(true);
                        if (!["flat", "sphere"].includes(plotType)) {
                            setPlotType("flat");
                        }
                    } else {
                        setIsFlat(false);
                    }
                    const aspectRatio = shape[shapeLength - 2] / shape[shapeLength - 1];
                    const timeRatio = shape[shapeLength - 3] / shape[shapeLength - 1];
                    setShape(new THREE.Vector3(2, aspectRatio * 2, Math.max(timeRatio, 2)));
                }))
                //---- Metadata ----//
                const units: string[] = []
                
                promises.push(GetAttributes(variable).then((result) => {
                    if (!active) return;
                    setMetadata(result);
                    setStableMetadata(result);
                    units[0] = result.units;
                }));
                if (bivariate)promises.push(GetAttributes(variable2).then((result) => {
                    units[1] = result.units;
                }));

                //---- DimInfo ----//
                promises.push(GetDimInfo(variable).then((arrays) => {
                    if (!active) return;
                    let { dimArrays, dimUnits, dimNames } = arrays;
                    useGlobalStore.setState({dimArrays, dimNames, dimUnits, 
                        axisDimArrays: dimArrays, axisDimNames: dimNames, axisDimUnits: dimUnits});
                    const { axisMapping } = useZarrStore.getState();
                    const yIdx = (axisMapping.y >= 0 && axisMapping.y < dimArrays.length) ? axisMapping.y : Math.max(0, dimArrays.length - 2);
                    const targetDim = dimArrays[yIdx] || dimArrays[0];
                    const shouldFlip = (targetDim && targetDim.length >= 2) ? targetDim[1] < targetDim[0] : false;
                    setFlipY(shouldFlip);   
                }))
                Promise.all(promises).then(async () =>{
                    if (!active) return;
                    try{
                        if (!pendingChunk) await parseExtent();
                    } catch{}
                    if (!active) return;
                    setValueScales(valueScales)
                    useAnalysisStore.setState({valueScalesOrig: null, analysisStore: initStore})
                    setStatus("Building textures...");
                    await yieldToPaint();
                    if (!active) return;
                    await createDataTexture(() => active);
                    if (!active) return;
                    if (pendingChunk) {
                        const { zIdx, slice: zSlice } = pendingChunk;
                        setZRange(zIdx, zSlice);
                        usePlotStore.setState({ zSlice, animProg: 0 });
                        useZarrStore.setState({ zSlice, pendingChunk: null });
                        useGlobalStore.setState({ transects: {}, dimCoords: {} });
                    } else if (preProject) {
                        usePlotStore.setState({
                            nativeCRS: urlNativeCRS ?? usePlotStore.getState().nativeCRS,
                            destCRS: urlDestCRS,
                            preProject: false
                        });
                        reproject();
                    }
                    else handleIrregularGrid();
                    setShow(true);
                    setPlotOn(true);
                    setUnits(units)
                    setScalingFactors(scalingFactors)
                    await yieldToPaint();
                }).catch(fail);
            } catch (error) {
                fail(error);
            }
            return () => {
                active = false;
                if (pendingChunk && useZarrStore.getState().pendingChunk === pendingChunk) {
                    useZarrStore.setState({ pendingChunk: null });
                }
            };
        } else {
            setMetadata(null);
        }
    }, [reFetch]); 

  useEffect(() => {
    // A newly keyed plot can render with the previous plot's already released textures.
    if (mainTextures !== useGlobalStore.getState().mainTextures) return;
    return () => {
      if (mainTextures) {
        mainTextures.forEach(tex => {
          tex.dispose();
        });
      }
    };
  }, [mainTextures]);

    return { show, stableMetadata };
};

