import * as THREE from 'three'
import { useMemo, useEffect, useRef } from 'react';
import { parseUVCoords, getUnitAxis, GetTransect, GetCurrentArray, getCRSTransect } from '@/lib/helpers';
import { sampleCRS } from '@/gpu/textures/ProjectionUtils';
import { useAnalysisStore } from '@/stores/AnalysisStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { usePlotStore } from '@/stores/PlotStore';
import { useShallow } from 'zustand/shallow';
import { evaluateColorMap } from '@/gpu/textures';
import { useDimAxis } from '@/hooks';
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
  const {selectTransect, xRange, yRange, zRange,getColorIdx, incrementColorIdx} = usePlotStore(useShallow(s =>({
    selectTransect: s.selectTransect, xRange: s.xRange, yRange: s.yRange, zRange: s.zRange,
    getColorIdx: s.getColorIdx, incrementColorIdx: s.incrementColorIdx
  })))

  const lastNormal = useRef<number | null>( 0 )
	
  function HandleTransect(event: THREE.Intersection){
    const uv = event.uv!;
    const transectUV = new THREE.Vector2().copy(uv); // Need this to flipY if necessary
    const normal = event.normal!;
    let newUV: THREE.Vector2 | undefined;
    let crsStrip;
    if (remapTexture){ // Get new UV if reprojected and along z Axis
      if (Math.abs(normal.z) > 0.5){ // If its along the Z just grab the full transect at new UV
        const [thisUV, isValid] = sampleCRS(remapTexture, uv.x, flipY ? 1-uv.y: uv.y) // Weird double flippiing of UVs with flipY. Has something to do with how projected data is done. 
        if (flipY) thisUV.y = 1-thisUV.y
        if (isValid) newUV = thisUV;
        else{
          return;
        } 
      } else if (Math.abs(normal.x) > 0.5){ // If along Either X or y, we need a new function to resample the transect into the new CRS
        crsStrip = getCRSStrip(remapTexture, uv.y, true)
      } else {
        crsStrip = getCRSStrip(remapTexture, uv.x, false)
      }
      
    }
    const dimAxis = getUnitAxis(normal);
    if (dimAxis != lastNormal.current){
      setTransects({}); //Clear transects if new axis
      setDimCoords({});
    }
    lastNormal.current = dimAxis;
    const coordUV = parseUVCoords({normal:normal,uv})
    transectUV.y = flipY ? 1 - uv.y : uv.y;
    let transectData;
    if ( crsStrip) transectData = getCRSTransect(analysisMode ? analysisArray : GetCurrentArray(), {uv, normal}, dataShape, crsStrip)
    else transectData = GetTransect({ uv: newUV ?? transectUV, normal })
    const plotDim = (normal.toArray()).map((val, idx) => {
      if (Math.abs(val) > 0) {
        return idx;
      }
      return null;}).filter(idx => idx !== null);
    setPlotDim(2-plotDim[0]) //I think this 2 is only if there are 3-dims. Need to rework the logic
    
    let dimCoords = coordUV.map((val,idx)=>val ? allAxis[idx][Math.round(val*allAxis[idx].length)] : null)
    const thisDimNames = axisDimNames.filter((_,idx)=> dimCoords[idx] !== null)
    const thisDimUnits = axisDimUnits.filter((_,idx)=> dimCoords[idx] !== null)
    dimCoords = dimCoords.filter(val => val !== null)
    const transectID = `${dimCoords[0]}_${dimCoords[1]}`
    const transect = {
      color: evaluateColorMap(getColorIdx() / 10, 'Paired'),
      normal,
      uv,
      newUV, // Delete this if never solve moving between projections. ATM is redundant
      data: transectData
    }
    updateTransects({ [transectID] : transect})
    incrementColorIdx();
    const dimObj = {
      first:{
        name:thisDimNames[0],
        loc:dimCoords[0] ?? 0,
        units:thisDimUnits[0] ?? ''
      },
      second:{
        name:thisDimNames[1],
        loc:dimCoords[1] ?? 0,
        units:thisDimUnits[1] ?? ''
      },
      plot:{
        units:axisDimUnits[2-plotDim[0]] ?? ''
      }
    }
    updateDimCoords({[transectID] : dimObj})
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

