import { useGlobalStore } from '@/stores/GlobalStore';
import { usePlotStore } from '@/stores/PlotStore';
import { UVCube } from '@/components/plots';
import { uniformUpdater } from '@/gpu/tsl/utils/uniformUpdater';
import * as u from '@/gpu/tsl/utils/uniforms';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three/webgpu';
import { useShallow } from 'zustand/shallow';
import { createVolumeMaterial } from '@/gpu/tsl';
import { cmap } from '@/gpu/tsl/utils/uniforms';
import { buildTransferLUT } from '@/gpu/tsl/utils/volumeHelpers';
import { sampleColormap } from '@/gpu/textures/colormap';
import { ColumnMeshes } from './TransectMeshes';
import { benchEnabled, frameRendered, frameStarting, span } from '@/lib/bench';
export const DataCube = ( ) => {
    const {shape, flipY, remapTexture, hasBricks} = useGlobalStore(useShallow(s => ({
		shape:s.shape, flipY:s.flipY, remapTexture:s.remapTexture, hasBricks: Boolean(s.coarseVolume)
	}))) //We have to useShallow when returning an object instead of a state. I don't fully know the logic yet
    const { useOrtho, valueRange, useRayMarch, volumeMode, transparency, 
		vTransferScale, revTransparency, interpPixels, colorScale} = usePlotStore(useShallow(s => ({
			useOrtho:s.useOrtho, valueRange:s.valueRange, useRayMarch:s.useRayMarch, volumeMode:s.volumeMode,
			transparency:s.transparency, vTransferScale:s.vTransferScale, revTransparency:s.revTransparency, interpPixels:s.interpPixels, colorScale: s.colorScale
		})))
	// Brick space doesn't match data space under reprojection, so bricks are off while remapped
	const useBricks = hasBricks && !remapTexture;
  	const shaderMaterial = useMemo(() => span(useBricks ? 'material.build.bricks' : 'material.build',
		() => createVolumeMaterial(useRayMarch ? 'raymarch' : 'dda', volumeMode, useOrtho, useBricks))
	, [useRayMarch, volumeMode, remapTexture, useOrtho, interpPixels, colorScale, useBricks]);
  	const geometry = useMemo(() => new THREE.BoxGeometry(shape.x, shape.y, shape.z), [shape]);
	const cmapFunc = (val: number) => sampleColormap(val, cmap.value as THREE.DataTexture)
	// --- GENERATE LUT --- //
	useEffect(()=>{
		const newLUT = buildTransferLUT({ 
			cmap:cmapFunc,
			threshold:valueRange as [number, number], 
			revTransparency, 
			transparency, 
			opacityMag:vTransferScale, 
			useClipScale:false
		})
		u.tfLUT.value = newLUT;
		u.transparency.value = transparency;
	},[valueRange, revTransparency, transparency, vTransferScale, cmap.value])
	uniformUpdater();
	// --- CLEANUP --- //
    useEffect(()=>()=>{ shaderMaterial.dispose() },[shaderMaterial])
    useEffect(()=>()=>{ geometry.dispose() },[geometry])
	return (
		<group >
		<ColumnMeshes />
		<UVCube />  
		<mesh scale={[1,flipY ? -1 : 1,1]} geometry={geometry} material={shaderMaterial}
			onBeforeRender={benchEnabled ? frameStarting : undefined}
			onAfterRender={benchEnabled ? frameRendered : undefined}
		/>
		</group>
	)
}