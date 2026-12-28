"use client";
import { useAnalysisStore } from '@/stores/AnalysisStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { usePlotStore } from '@/stores/PlotStore';
import { evaluateColorMap } from '@/gpu/textures';
import { useAxisIndices, useDimAxis } from '@/hooks';
import { uniformUpdater } from '@/gpu/tsl/utils/uniformUpdater';
import { GetCurrentArray, GetCurrentSlice, GetTimeSeries, GetZChunk, parseUVCoords } from '@/lib/helpers';
import { ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { useShallow } from 'zustand/shallow';
import { sampleCRS } from '@/gpu/textures/ProjectionUtils';
import { createFlatMapMaterial } from '@/gpu/tsl/flatMap';
import { InfoViewer } from '@/components/elements/InfoViewer';
import { SquareMeshes } from './TransectMeshes';
import { getFlatScale } from './utils/flatScale';
const FlatMap = () => {
    // ---- Imports ---- //
    const {flipY, dimNames, dimUnits, isFlat, variable2,
      dataShape, remapTexture, shape, 
      bivariate, setPlotDim,updateDimCoords, updateTimeSeries, transferFunc} = useGlobalStore(useShallow(s => ({
        flipY:s.flipY, dimNames:s.dimNames, dimUnits:s.dimUnits, 
        isFlat:s.isFlat, dataShape:s.dataShape, bivariate: s.bivariate,
        remapTexture:s.remapTexture, shape:s.shape, variable2: s.variable2,
        setPlotDim:s.setPlotDim, updateDimCoords:s.updateDimCoords, 
        updateTimeSeries:s.updateTimeSeries, transferFunc: s.transferFunc
      })))
    const {animProg, selectTS, colorScale, interpPixels, getColorIdx, incrementColorIdx} = usePlotStore(useShallow(s => ({
        animProg:s.animProg, selectTS:s.selectTS, colorScale: s.colorScale, interpPixels: s.interpPixels,
        getColorIdx:s.getColorIdx, incrementColorIdx:s.incrementColorIdx
      })))
    const {analysisDim:axis, analysisMode, analysisArray} = useAnalysisStore(useShallow(s => s))
    // --- DIMENSIONS --- //
    const {xIdx, yIdx, zIdx} = useAxisIndices()
    const arrays = useDimAxis();
    const {xArray, yArray, zArray} = useMemo(()=>{
      if (analysisMode && axis){
        return{
          xArray: axis == 1 ? arrays.xArray : arrays.yArray,
          yArray: arrays.zArray,
          zArray: arrays.zArray
        }
      }
      return arrays
    },[arrays, analysisMode, axis])
    const dimSlices = [zArray, yArray, xArray]
    const shapeRatio = useMemo(()=> {
		if (dataShape.length == 2 || !(analysisMode && axis)) return shape.y/shape.x
		const thisShape = dataShape.filter((_val, idx) => idx != axis)
		return thisShape[0]/thisShape[1]
    }, [axis, shape, dataShape, analysisMode] )
    // --- Geometry --- //
    const geometry = useMemo(()=>new THREE.PlaneGeometry(2,2*shapeRatio),[shapeRatio])
    const rotateMap = analysisMode && axis == 2;
    // ----- Info Viewer----- //
    const [loc, setLoc] = useState<[number, number]>([0,0]);
    const [showInfo, setShowInfo] = useState(false);
    const vals = useRef<number[]>([0]);
    const coords = useRef<number[]>([0,0]);
    const dimInfo = useMemo(()=>{
		const [first, second] = analysisMode && axis ? (axis == 1 ? [xIdx, zIdx] : [zIdx, yIdx]) : [xIdx, yIdx]
		return { names: [dimNames[first], dimNames[second]], units: [dimUnits[first], dimUnits[second]] }
    },[analysisMode, axis, dimNames, dimUnits, xIdx, yIdx, zIdx])

    const zElement = Math.min(Math.floor(animProg * dataShape[0]), dataShape[0] - 1)
    const {zChunk, zStart} = GetZChunk(zElement)
    const sampleArrays = useMemo(()=>{
        if (analysisMode) return [analysisArray]
        const readArray = (variable?: string) => isFlat ? GetCurrentArray(undefined, variable) : GetCurrentSlice(zChunk, undefined, variable)
        return bivariate ? [readArray(), readArray(variable2)] : [readArray()]
    }, [analysisMode, analysisArray, bivariate, variable2, isFlat, zChunk])

    const handleMove = useCallback((e: ThreeEvent<PointerEvent>) => {
        const pointerUV = e.uv;
        if (!pointerUV) return;
        let uv = pointerUV;
        setLoc([e.clientX, e.clientY]);
        if (remapTexture){
          const [thisUV, isValid] = sampleCRS(remapTexture, uv.x, uv.y)
          uv = thisUV;
          if (!isValid){
            vals.current = [NaN];
            coords.current = [thisUV.y,thisUV.x]
            return;
          }
        }
		// When remapped, xArray/yArray hold the projected ticks, not the data grid
		const [ySize, xSize] = remapTexture ? dataShape.slice(-2) : [yArray.length, xArray.length]
		const zOffset = isFlat ? 0 : analysisMode ? Math.floor(zArray.length * animProg) : zElement - zStart
		const dataIdx = xSize * Math.floor(uv.y * ySize) + Math.floor(uv.x * xSize) + zOffset * xSize * ySize
		vals.current = sampleArrays.map(array => transferFunc(array ? array[dataIdx] : 0))
		const xId = Math.floor(pointerUV.x * xArray.length)
		const yId = Math.floor(pointerUV.y * yArray.length)
		coords.current = rotateMap ? [yArray[yId], xArray[xId]] : [xArray[xId], yArray[yId]]
    }, [sampleArrays, remapTexture, dataShape, xArray, yArray, zArray, analysisMode, transferFunc, isFlat, animProg, rotateMap, zElement, zStart])
    // ----- TIMESERIES ----- //
    function HandleTimeSeries(event: THREE.Intersection){
		const uv = event.uv;
		if (!uv) return;
		const tsUV = flipY ? new THREE.Vector2(uv.x, 1-uv.y) : uv
		const normal = new THREE.Vector3(0,0,1)
		let sampleUV = uv
		if (remapTexture){
			const [thisUV, isValid] = sampleCRS(remapTexture, tsUV.x, tsUV.y) // Weird double flippiing of UVs with flipY. Has something to do with how projected data is done.
			if (!isValid) return;
			if (flipY) thisUV.y = 1-thisUV.y
			sampleUV = thisUV
		}
		setPlotDim(0) //I think this 2 is only if there are 3-dims. Need to rework the logic
		const [first, second] = parseUVCoords({normal, uv:tsUV}).flatMap((val, idx) => val
			? [{ name: dimNames[idx], loc: dimSlices[idx][Math.round(val*dimSlices[idx].length)] ?? 0, units: dimUnits[idx] }]
			: [])
		const tsID = `${first?.loc}_${second?.loc}`
		updateTimeSeries({ [tsID]: { color: evaluateColorMap(getColorIdx() / 10, 'Paired'), data: GetTimeSeries({uv: sampleUV, normal}), normal, uv: tsUV } })
		incrementColorIdx();
		updateDimCoords({ [tsID]: { first, second, plot: { units: dimUnits[0] } } })
    }
    // ----- SHADER MATERIAL ----- //
    uniformUpdater();
    const shaderMaterial = useMemo(() => createFlatMapMaterial(), [colorScale, interpPixels]) ;
    useEffect(()=>{
      // This is duplicated. Probably shoud just move it to Plot.tsx
      useGlobalStore.setState({timeSeries:{}, dimCoords:{}})
    },[remapTexture])
    // --- CLEANUP --- //
    useEffect(()=>()=>{ shaderMaterial.dispose() },[shaderMaterial])
    useEffect(()=>()=>{ geometry.dispose() },[geometry])
  return (
    <>
    <SquareMeshes />
    <InfoViewer loc={loc} vals={vals.current} show={showInfo} 
      dimfo={{
        locs:coords.current,
        ...dimInfo
      }}
    />
    <mesh 
      material={shaderMaterial} 
      geometry={geometry} 
      scale={getFlatScale(flipY, analysisMode ? axis : null)}
      rotation={[0,0,rotateMap ? Math.PI/2 : 0]}
      onPointerEnter={()=>{setShowInfo(true) }}
      onPointerLeave={()=>{setShowInfo(false) }}
      onPointerMove={handleMove}
      onClick={selectTS && HandleTimeSeries}
    />
    </>
  )
}

export { FlatMap };

