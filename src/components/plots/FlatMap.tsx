"use client";

import { useAnalysisStore } from '@/stores/AnalysisStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { usePlotStore } from '@/stores/PlotStore';
import { evaluateColorMap } from '@/gpu/textures';
import { useAxisIndices, useDimAxis } from '@/hooks';
import { uniformUpdater } from '@/gpu/tsl/utils/uniformUpdater';
import { GetCurrentArray, GetCurrentSlice, GetTimeSeries, parseUVCoords } from '@/lib/helpers';
import { ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { useShallow } from 'zustand/shallow';
import { sampleCRS } from '@/gpu/textures/ProjectionUtils';
import { createFlatMapMaterial } from '@/gpu/tsl/flatMap';
import { InfoViewer } from '@/components/elements/InfoViewer';
import { SquareMeshes } from './TransectMeshes';
import { useZarrStore } from '@/stores/ZarrStore';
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
    const {animProg, animate, selectTS, colorScale, interpPixels, getColorIdx, incrementColorIdx} = usePlotStore(useShallow(s => ({
        animProg:s.animProg, animate:s.animate, selectTS:s.selectTS, colorScale: s.colorScale, interpPixels: s.interpPixels,
        getColorIdx:s.getColorIdx, incrementColorIdx:s.incrementColorIdx
      })))
    const currentChunks = useZarrStore(s => s.currentChunks)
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
      if (dataShape.length == 2){
        return shape.y/shape.x
      } else if (analysisMode && axis){
        const thisShape = dataShape.filter((_val, idx) => idx != axis)
        return thisShape[0]/thisShape[1]
      } else {
        return shape.y/shape.x
      }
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
      if (analysisMode && axis){
        return{
          names: axis == 1 
            ? [dimNames[xIdx], dimNames[zIdx]]
            : [dimNames[zIdx] , dimNames[yIdx]],
          units: axis == 1 
            ? [dimUnits[xIdx], dimUnits[zIdx]]
            : [dimUnits[zIdx] , dimUnits[yIdx]],
        }
      }
      return {
        names: [dimNames[xIdx], dimNames[yIdx]],
        units: [dimUnits[xIdx], dimUnits[yIdx]]
      }
    },[analysisMode, axis, dimNames, dimUnits, xIdx, yIdx, zIdx])

    const prevZIndex = useRef()

    const [sampleArrays, setSampleArrays] = useState([])
    useEffect(()=>{
		if (analysisMode || animate) return;
		const zLength = currentChunks.z[1] - currentChunks.z[0]
		const zOffset = Math.min(Math.floor(animProg * zLength), zLength)
		const zIndex = zOffset + currentChunks.z[0];
		if (zIndex == prevZIndex.current) return
		const thisSlice =  bivariate
            ? [GetCurrentSlice(zIndex), GetCurrentSlice(zIndex, undefined, variable2)]
            : [GetCurrentSlice(zIndex)]
		setSampleArrays(thisSlice)
		prevZIndex.current = zIndex
    }, [animate])

    useEffect(()=>{ 
		const zLength = currentChunks.z[1] - currentChunks.z[0]
		const zOffset = Math.min(Math.floor(animProg * zLength), zLength)
		const zIndex = zOffset + currentChunks.z[0];
		const thisSlice = analysisMode 
        ? [analysisArray] 
        : 
       bivariate
            ? [GetCurrentSlice(zIndex), GetCurrentSlice(zIndex, undefined, variable2)]
            : [GetCurrentSlice(zIndex)]
		setSampleArrays(thisSlice)
	}, [analysisMode, analysisArray, bivariate, variable2])

    const handleMove = useCallback((e: ThreeEvent<PointerEvent>) => {
      if (e.uv) {
        let {uv} = e;
        if (!uv) return;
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
        const { x, y } = uv;
        const xSize = xArray.length;
        const ySize = yArray.length;
        const xId = Math.floor(x * xSize);
        const yId = Math.floor(y * ySize);
        let dataIdx = xSize * yId + xId;
        const zOffset = isFlat ? 0 : Math.floor(zArray.length * animProg)
        dataIdx += zOffset * xSize*ySize
        const dataVal = sampleArrays.map(val => val ? val[dataIdx] : 0);
        vals.current = dataVal.map(num => transferFunc(num));
        coords.current = (analysisMode && axis == 2) ? [yArray[yId], xArray[xId]] : [xArray[xId],yArray[yId]]
      }
    }, [sampleArrays, remapTexture, xArray, yArray, zArray, analysisMode, setLoc, transferFunc, isFlat, animProg, axis])
    // ----- TIMESERIES ----- //
    function HandleTimeSeries(event: THREE.Intersection){
		const uv = event.uv;
		if (!uv) return;
		const tsUV = flipY ? new THREE.Vector2(uv.x, 1-uv.y) : uv
		let newUV: THREE.Vector2 | undefined;
		const normal = new THREE.Vector3(0,0,1)
		if (remapTexture){
			const [thisUV, isValid] = sampleCRS(remapTexture, uv.x, flipY ? 1-uv.y: uv.y) // Weird double flippiing of UVs with flipY. Has something to do with how projected data is done. 
			if (flipY) thisUV.y = 1-thisUV.y
			if (isValid) newUV = thisUV;
			else{
				return;
			}
		}

		const tempTS = GetTimeSeries({uv:newUV ?? uv,normal})
		setPlotDim(0) //I think this 2 is only if there are 3-dims. Need to rework the logic
		
		const coordUV = parseUVCoords({normal:normal,uv:tsUV})
		let dimCoords = coordUV.map((val,idx)=>val ? dimSlices[idx][Math.round(val*dimSlices[idx].length)] : null)
		const thisDimNames = dimNames.filter((_,idx)=> dimCoords[idx] !== null)
		const thisDimUnits = dimUnits.filter((_,idx)=> dimCoords[idx] !== null)
		dimCoords = dimCoords.filter(val => val !== null)
		const tsID = `${dimCoords[0]}_${dimCoords[1]}`
		const tsObj = {
			color: evaluateColorMap(getColorIdx() / 10, 'Paired'),
			data: tempTS,
			normal,
			uv: tsUV,
		}
		incrementColorIdx();
		updateTimeSeries({ [tsID] : tsObj})
		const dimObj = {
			first:{
			name:thisDimNames[0],
			loc:dimCoords[0] ?? 0,
			units:thisDimUnits[0]
			},
			second:{
			name:thisDimNames[1],
			loc:dimCoords[1] ?? 0,
			units:thisDimUnits[1]
			},
			plot:{
			units:dimUnits[0]
			}
		}
		updateDimCoords({[tsID] : dimObj})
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
      scale={[((analysisMode && axis == 2) && flipY) ? -1:  1, flipY ? -1 : ((analysisMode && axis == 2) ? -1 : 1) , 1]}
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

