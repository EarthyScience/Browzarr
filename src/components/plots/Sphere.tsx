import { evaluateColorMap } from '@/gpu/textures';
import { uniformUpdater } from '@/gpu/tsl/utils/uniformUpdater';
import { useGlobalStore } from '@/stores/GlobalStore';
import { usePlotStore } from '@/stores/PlotStore';
import { useDimAxis } from '@/hooks';
import { useCoordBounds } from '@/hooks/useCoordBounds';
import { GetTransect, parseUVCoords, uvToIndex } from '@/lib/helpers';
import { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { useShallow } from 'zustand/shallow';
import { createSphereMaterial } from '@/gpu/tsl/sphere';
import { SquareMeshes } from './TransectMeshes';

function XYZtoRemap(xyz : THREE.Vector3, latBounds: number[], lonBounds : number[]){
    const lon = -Math.atan2(xyz.z,xyz.x)
    const lat = Math.asin(xyz.y);
    const u = THREE.MathUtils.euclideanModulo(lon - lonBounds[0], 2*Math.PI)/(lonBounds[1]-lonBounds[0]) // Wrapped like giveUV in the shader
    const v = (lat - latBounds[0])/(latBounds[1]-latBounds[0])
    return new THREE.Vector2(u,v)
}

export const Sphere = () => {
    const { dimNames, dimUnits, flipY,
          setPlotDim,updateDimCoords, updateTransects} = useGlobalStore(useShallow(s => ({
            dimNames: s.dimNames, dimUnits: s.dimUnits, flipY: s.flipY, 
            setPlotDim: s.setPlotDim, updateDimCoords: s.updateDimCoords, updateTransects: s.updateTransects
          })))
    const { selectTransect, sphereResolution, interpPixels, colorScale,
      getColorIdx, incrementColorIdx} = usePlotStore(useShallow(s => ({
        selectTransect: s.selectTransect, sphereResolution: s.sphereResolution, interpPixels: s.interpPixels, colorScale: s.colorScale,
         getColorIdx: s.getColorIdx, incrementColorIdx: s.incrementColorIdx
      }))) 
    const {xArray, yArray, zArray} = useDimAxis();
    const dimSlices = [zArray, yArray, xArray];
    const geometry = useMemo(() => new THREE.IcosahedronGeometry(1, sphereResolution), [sphereResolution]);
    const shaderMaterial = useMemo( () => createSphereMaterial() , [interpPixels, colorScale])
    // No reprojection on Sphere. Remains static and can't update
    uniformUpdater();
    const backMaterial = useMemo(()=>{
      const mat = shaderMaterial.clone()
      mat.side = THREE.BackSide;
      return mat;
    },[shaderMaterial])
    const {lonBounds, latBounds} = useCoordBounds()
    function HandleTransect(event: THREE.Intersection){
        const point = event.point.normalize();
        const uv = XYZtoRemap(point, latBounds, lonBounds);
        if (uv.x > 1 || uv.y < 0 || uv.y > 1) return; // Clicked outside the data
        const normal = new THREE.Vector3(0,0,1)
        const transectData = GetTransect({uv,normal})
        uv.y = flipY ? 1 - uv.y : uv.y; // Only the labels and markers need the flip. latBounds are already reversed
        setPlotDim(0) //I think this 2 is only if there are 3-dims. Need to rework the logic
        const coordUV = parseUVCoords({normal:normal,uv})
        let dimCoords = coordUV.map((val,idx)=>val !== null ? dimSlices[idx][uvToIndex(val, dimSlices[idx].length)] : null)
        const thisDimNames = dimNames.filter((_,idx)=> dimCoords[idx] !== null)
        const thisDimUnits = dimUnits.filter((_,idx)=> dimCoords[idx] !== null)
        dimCoords = dimCoords.filter(val => val !== null)
        const transectID = `${dimCoords[0]}_${dimCoords[1]}`
        const transect = {
          color: evaluateColorMap(getColorIdx() / 10, 'Paired'),
          data: transectData,
          normal,
          uv,
        }
        incrementColorIdx();
        updateTransects({ [transectID] : transect})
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
        updateDimCoords({[transectID] : dimObj})
      }
	// --- CLEANUP --- //
	useEffect(()=>()=>{ shaderMaterial.dispose() },[shaderMaterial])
	useEffect(()=>()=>{ geometry.dispose() },[geometry])
	useEffect(()=>()=>{ backMaterial.dispose() },[backMaterial])
  return (
    <group scale={[1, 1, 1]}>
      <SquareMeshes />
      <mesh renderOrder={1} geometry={geometry} material={shaderMaterial} onClick={e=>selectTransect && HandleTransect(e)}/>
      <mesh renderOrder={0} geometry={geometry} material={backMaterial} />
    </group>
  )
}
