import React, {useRef, useMemo, useEffect, useState} from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGlobalStore } from '@/stores/GlobalStore';
import { useShallow } from 'zustand/shallow'
import { useGraphStore } from '@/stores/GraphStore';
import { usePlotStore } from '@/stores/PlotStore';
import { useTheme } from 'next-themes';

interface pointSetters{
  setPointID:React.Dispatch<React.SetStateAction<[string,number]>>,
  setPointLoc:React.Dispatch<React.SetStateAction<number[]>>,
  setShowPointInfo:React.Dispatch<React.SetStateAction<boolean>>,
}

function PlotPoints({ points, tsID, instanceVals, pointSetters, scalers }: { points: THREE.Vector3[]; tsID: string, instanceVals:number[], pointSetters:pointSetters; scalers:{xScale:number,yScale:number} }) {
  const ref = useRef<THREE.InstancedMesh | null>(null);
  const count = points.length;
  const lastID = useRef<number | null>(null);
  const [_reRender,setreRender] = useState<boolean>(false);
  const {setPointID, setPointLoc,setShowPointInfo} = pointSetters;
  const zoomRef = useRef<number>(1);
  const {pointColor, pointSize, useCustomPointColor} = useGraphStore(useShallow(s => s))
  const {xScale, yScale} = scalers;
  const {timeSeries} = useGlobalStore(useShallow(s => s))
  const valueRange = usePlotStore(s => s.valueRange)
  const [r, g, b] = timeSeries[tsID]['color']
  const {resolvedTheme} = useTheme()
  const colorScaler = resolvedTheme == "light" 
      ? 1/300
      : 1/200
  const geometry = useMemo(() => new THREE.SphereGeometry(pointSize), [pointSize])
  const material = useMemo(()=> new THREE.MeshBasicMaterial({color: new THREE.Color()
      .setRGB(r*colorScaler, g*colorScaler, b*colorScaler).convertSRGBToLinear()}),[pointColor, useCustomPointColor, timeSeries, colorScaler])  // It was converting to sRGB colorspace while the line shader uses linear

  const updateMatrices = () => {
    if (!ref.current) return
    const dummy = new THREE.Object3D()
    const s = pointSize / zoomRef.current

    for (let i = 0; i < count; i++) {
      const [x, y, z] = points[i].toArray()
      const val = instanceVals?.[i]
      const outOfRange = val !== undefined && (val > valueRange[1] || val < valueRange[0])
      const valid = [x, y, z].every(Number.isFinite)
      if (!valid || outOfRange) dummy.position.set(0, 0, 110)
      else dummy.position.set(x * (xScale / 2), y * yScale, 1)
      dummy.scale.setScalar(s)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    }

    ref.current.instanceMatrix.needsUpdate = true
    ref.current.computeBoundingSphere()
  }
  useEffect(updateMatrices, [points, instanceVals, valueRange, count, xScale, yScale, pointSize, geometry, material])

  useFrame(({camera})=>{
    if (camera.zoom !== zoomRef.current){
      zoomRef.current = camera.zoom
      updateMatrices()
    }
  })

  function scalePoint(e: any) {
    const zoom = zoomRef.current
    if (ref.current) {
      const thisID = e.instanceId;
      const dummy = new THREE.Object3D();
      const matrix = new THREE.Matrix4();
      const position = new THREE.Vector3();
      if (thisID != lastID.current && lastID.current){ //Revert last big point to small
        ref.current.getMatrixAt(lastID.current, matrix);
        position.setFromMatrixPosition(matrix)
        dummy.scale.set(pointSize/zoom, pointSize/zoom, pointSize/zoom)
        dummy.position.copy(position)
        dummy.updateMatrix()
        ref.current.setMatrixAt(lastID.current,dummy.matrix)
      }
      lastID.current = thisID;
      ref.current.getMatrixAt(thisID, matrix);
      position.setFromMatrixPosition(matrix);
      // Apply hover scale with data scaling
      dummy.scale.set(3 * pointSize/zoom, 3 * pointSize/zoom, 3/zoom);
      dummy.position.copy(position);
      dummy.updateMatrix();
      ref.current.setMatrixAt(e.instanceId, dummy.matrix);
      ref.current.instanceMatrix.needsUpdate = true;
      setreRender((x) => !x);
      setPointID([tsID, e.instanceId])
      setPointLoc([e.clientX,e.clientY])
      setShowPointInfo(true)
    }
  }

  function restorePoint(e: any){
    const exitID = e.instanceId;
    const zoom = zoomRef.current
    if (ref.current){
      const dummy = new THREE.Object3D();
      const matrix = new THREE.Matrix4()
      const position = new THREE.Vector3()
      if (lastID.current){
        ref.current.getMatrixAt(exitID,matrix)
        position.setFromMatrixPosition(matrix)
        // Restore normal scale with data scaling
        dummy.scale.set(pointSize/zoom, pointSize/zoom, pointSize/zoom)
        dummy.position.copy(position)
        dummy.updateMatrix()
        ref.current.setMatrixAt(exitID,dummy.matrix)
        ref.current.instanceMatrix.needsUpdate = true
        setreRender(x=>!x)
        const check = exitID == lastID.current;
        setShowPointInfo(check ? false : true)
      }
    }
  }

  return (
    <>
    <mesh position={[0, 0, 5]} onPointerEnter={scalePoint} onPointerLeave={restorePoint}>
      <instancedMesh ref={ref} args={[geometry, material, count]} />
    </mesh>
    </>
    )
  }

export {PlotPoints}
