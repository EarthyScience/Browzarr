import * as THREE from 'three'
import { useMemo, useEffect } from 'react';
import { parseUVCoords, getUnitAxis, GetTransect, GetCurrentArray, getCRSTransect, uvToIndex } from '@/lib/helpers';
import { sampleCRS } from '@/gpu/textures/ProjectionUtils';
import { useAnalysisStore } from '@/stores/AnalysisStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { usePlotStore } from '@/stores/PlotStore';
import { useShallow } from 'zustand/shallow';
import { evaluateColorMap } from '@/gpu/textures';
import { useAxisIndices, useDimAxis } from '@/hooks';
import { getCRSStrip } from '@/gpu/textures/ProjectionUtils';

function normalizeUV(uv:number, scale:number, pos:number){
  return (uv*scale) + (pos-0.5*scale+0.5)
}

function updateFace(
  startID:number, 
  xData:{pos:number, scale:number},
  yData:{pos:number, scale:number}, 
  uvs:THREE.BufferAttribute | THREE.InterleavedBufferAttribute){
  for (let i=startID; i < startID+4; i++){
    const thisX = uvs.getX(i)
    const thisY = uvs.getY(i)
    const newX = normalizeUV(thisX, xData.scale, xData.pos)
    const newY = normalizeUV(thisY, yData.scale, yData.pos)
    uvs.setX(i,newX)
    uvs.setY(i,newY)
  }
}

const UpdateUVs = (
  geometry: THREE.BoxGeometry, 
  xData:{
    xPos: number,
    xScale: number
  }, 
  yData:{ 
    yPos: number,
    yScale: number
  },
  zData:{
    zPos: number,
    zScale: number
  }) => {
  const uvs = geometry.attributes.uv;
  const {xPos, xScale} = xData;
  const {yPos, yScale} = yData;
  const {zPos, zScale} = zData;
  //X+
  updateFace(0, {pos:zPos, scale:zScale}, {pos:yPos, scale:yScale}, uvs)
  //X-
  updateFace(4, {pos:zPos, scale:zScale}, {pos:yPos, scale:yScale}, uvs)
  //Y+
  updateFace(8, {pos:xPos, scale:xScale}, {pos:zPos, scale:zScale}, uvs)
  //Y-
  updateFace(12, {pos:xPos, scale:xScale}, {pos:zPos, scale:zScale}, uvs)
  //Z+
  updateFace(16, {pos:xPos, scale:xScale}, {pos:yPos, scale:yScale}, uvs)
  //Z-
  updateFace(20, {pos:xPos, scale:xScale}, {pos:yPos, scale:yScale}, uvs)
}


export const UVCube = ( {scale} : {scale?:THREE.Vector3} )=>{
	const {shape, dataShape, axisDimNames,axisDimUnits, remapTexture, flipY,
		setTransects,setPlotDim,setDimCoords, updateTransects, 
		updateDimCoords} = useGlobalStore(useShallow(s =>({
		shape: s.shape, axisDimNames: s.axisDimNames, axisDimUnits: s.axisDimUnits, dataShape: s.dataShape,
		remapTexture: s.remapTexture, flipY: s.flipY, setTransects: s.setTransects, setPlotDim: s.setPlotDim, setDimCoords: s.setDimCoords,
		updateTransects: s.updateTransects, updateDimCoords: s.updateDimCoords
		})))
	const {analysisMode, analysisArray} = useAnalysisStore(useShallow(s => s))
	const {xArray, yArray, zArray} = useDimAxis();
	const allAxis = [zArray, yArray, xArray];
		const {xIdx, yIdx, zIdx} = useAxisIndices();
		const axisIndices = [zIdx, yIdx, xIdx];
	const {selectTransect, xRange, yRange, zRange,getColorIdx, incrementColorIdx} = usePlotStore(useShallow(s =>({
		selectTransect: s.selectTransect, xRange: s.xRange, yRange: s.yRange, zRange: s.zRange,
		getColorIdx: s.getColorIdx, incrementColorIdx: s.incrementColorIdx
	})))
	function HandleTransect(event: THREE.Intersection){
		const uv = event.uv!;
		const normal = event.normal!;
		const plotDim = getUnitAxis(normal)!; // Position in [z, y, x], not the data dimension
		let transectUV = new THREE.Vector2(uv.x, flipY && plotDim !== 1 ? 1 - uv.y : uv.y); // On the Y faces uv.y runs along z, which is never flipped
		let crsStrip;
		if (remapTexture && plotDim === 0){
			const [remappedUV, isValid] = sampleCRS(remapTexture, transectUV.x, transectUV.y) // Already in data space, so no second flip
			if (!isValid) return;
			transectUV = remappedUV
		} else if (remapTexture) crsStrip = getCRSStrip(remapTexture, plotDim === 2 ? transectUV.y : uv.x, plotDim === 2)

		if (plotDim !== useGlobalStore.getState().plotDim){
			setTransects({}); //Clear transects if new axis
			setDimCoords({});
		}
		setPlotDim(plotDim)

		const data = crsStrip
			? getCRSTransect(analysisMode ? analysisArray : GetCurrentArray(), {uv, normal}, dataShape, crsStrip)
			: GetTransect({ uv: transectUV, normal })
		if (flipY && plotDim === 1) data.reverse() // Data is in storage order, but useDimAxis reverses yArray for the plot's axis
		const [first, second] = parseUVCoords({normal, uv}).flatMap((val, idx) => val === null ? [] : [{
			name: axisDimNames[axisIndices[idx]],
			loc: allAxis[idx][uvToIndex(val, allAxis[idx].length)] ?? 0,
			units: axisDimUnits[axisIndices[idx]] ?? ''
		}])
		const transectID = `${first.loc}_${second.loc}`
		updateTransects({ [transectID]: { color: evaluateColorMap(getColorIdx() / 10, 'Paired'), normal, uv, data } })
		incrementColorIdx();
		updateDimCoords({ [transectID]: { first, second, plot: { units: axisDimUnits[axisIndices[plotDim]] ?? '' } } })
	}

  useEffect(()=>{
    useGlobalStore.setState({transects:{}, dimCoords:{}})
  },[remapTexture])

  const {geometry, position} = useMemo(() => {
    const xScale = (xRange[1] - xRange[0])/2
    const yScale = (yRange[1] - yRange[0])/2
    const zScale = (zRange[1] - zRange[0])/2

    const aspect = shape.y/shape.x;
    const depth = shape.z/shape.x;

    const xPos = (xRange[1] + xRange[0]) / 2
    const yPos = (yRange[1] + yRange[0]) / 2
    const zPos = (zRange[1] + zRange[0]) / 2

    const geometry = new THREE.BoxGeometry(xScale, yScale, zScale)
    UpdateUVs(
      geometry,
      {xPos:xPos/2,xScale},
      {yPos:yPos/2,yScale},
      {zPos:-zPos/2, zScale}
    )
    const position = new THREE.Vector3(xPos, yPos * aspect, zPos * depth)
    return {geometry, position}
  }, [xRange, yRange, zRange, shape]);

  useEffect(() => {
    return () => {
      geometry.dispose(); // Dispose when unmounted
    };
  }, []);

  return (
      <mesh 
        geometry={geometry} 
        position={position} 
        scale={scale??shape} 
        onClick={(e) => {
          e.stopPropagation();
          if (e.intersections.length > 0 && selectTransect) {
            HandleTransect(e.intersections[0]);
          }
        }}
      >
        <meshBasicMaterial 
          colorWrite={false}
          depthWrite={false}
          transparent 
        />
      </mesh>
  )
}

