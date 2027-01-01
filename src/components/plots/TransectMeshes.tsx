import React, {useEffect, useMemo} from 'react'
import * as THREE from 'three'
import { usePlotStore } from '@/stores/PlotStore'
import { useGlobalStore } from '@/stores/GlobalStore'
import { useShallow } from 'zustand/shallow'
import { useCoordBounds } from '@/hooks/useCoordBounds'
import { useAxisIndices, useValueScales } from '@/hooks'

function remapToXYZ(sphereUV: THREE.Vector2, radius = 1): THREE.Vector3 {
	const u = -sphereUV.x;
	const v = sphereUV.y;
	const theta = u * Math.PI * 2;        // longitude, [0, 2π]
	const phi = v * Math.PI - Math.PI / 2; // latitude, [-π/2, π/2]

	return new THREE.Vector3(
		Math.cos(phi) * Math.cos(theta),
		Math.sin(phi),
		Math.cos(phi) * Math.sin(theta)
	).multiplyScalar(radius);
}

function uvToSphere(uv: THREE.Vector2, latBounds: number[], lonBounds: number[]): THREE.Vector2 {
	const u = uv.x;
	const v = uv.y;

	const sphereMinU = lonBounds[0] / (Math.PI * 2);
	const sphereMaxU = lonBounds[1] / (Math.PI * 2);

	const sphereMinV = (latBounds[0] + Math.PI / 2) / Math.PI;
	const sphereMaxV = (latBounds[1] + Math.PI / 2) / Math.PI;

	const sphereU = sphereMinU + u * (sphereMaxU - sphereMinU);
	const sphereV = sphereMinV + v * (sphereMaxV - sphereMinV);

	return new THREE.Vector2(sphereU, sphereV);
}

function normalToPos(uv: THREE.Vector2, normal:THREE.Vector3, ratios:{depthRatio:number, aspectRatio:number}, steps:{xSteps:number, ySteps:number, zSteps:number}): THREE.Vector3{
	let posZ, posY, posX: number;
	const {xSteps,ySteps,zSteps} = steps;
	const {aspectRatio, depthRatio} = ratios;
	if (Math.abs(normal.z) == 1){
		const flip = normal.z < 0;
		let x = flip ? (1-uv.x)-0.5: (uv.x-0.5)
		x = (Math.floor(x * xSteps ) + 0.5 )/xSteps;
		posX = x*2;
		const y = (Math.floor(uv.y * ySteps) + 0.5)/ySteps;
		posY = (y-0.5)*2*aspectRatio;
		posZ = 0;
	} else if (Math.abs(normal.y) == 1){
		const flip = normal.y > 0;
		let y = flip ? (1-uv.y)-0.5: (uv.y-0.5)
		y = (Math.floor(y * zSteps) + 0.5)/zSteps;
		const x = (Math.floor(uv.x * xSteps)+0.5)/xSteps;
		posX = (x-0.5)*2;
		posY = 0;
		posZ = y*Math.max(depthRatio,2);
	} else {
		const flip = normal.x > 0;
		let x = flip ? (1-uv.x)-0.5: (uv.x-0.5)
		x = (Math.floor(x * zSteps) + 0.5 )/zSteps;
		posX = 0;
		const y = (Math.floor(uv.y * ySteps) + 0.5)/ySteps;
		posY = (y-0.5)*2*aspectRatio;
		posZ = x*Math.max(depthRatio,2);
	}
	return new THREE.Vector3(posX, posY, posZ)
}

function normalToScale(normal:THREE.Vector3, ratios:{depthRatio:number, aspectRatio:number}, steps:{xSteps:number, ySteps:number, zSteps:number}){
	//This function scales meshes to match the observed size of the pixels
	let scaleZ, scaleY, scaleX: number;
	const {xSteps,ySteps,zSteps} = steps;
	const {aspectRatio, depthRatio} = ratios;
	if (Math.abs(normal.z) == 1){
		scaleX = 2/xSteps;
		scaleY = 2*aspectRatio/ySteps;
		scaleZ = Math.max(depthRatio,2);
	} else if (Math.abs(normal.y) == 1){
		scaleX = 2/xSteps;
		scaleY = 2*aspectRatio;
		scaleZ = Math.max(depthRatio,2)/zSteps;
	} else{
		scaleX = 2;
		scaleY = 2*aspectRatio/ySteps;
		scaleZ = Math.max(depthRatio,2)/zSteps;
	}
	return new THREE.Vector3(scaleX, scaleY, scaleZ);
}

export const SquareMeshes = () => {
	const {transects, dataShape, shape, flipY} = useGlobalStore(useShallow(s => ({
		transects: s.transects, dataShape: s.dataShape, shape: s.shape, flipY: s.flipY
	})))
	const {plotType, animProg, displacement, offsetNegatives, cScale, cOffset} = usePlotStore(useShallow(s => ({
		plotType: s.plotType, animProg: s.animProg, displacement: s.displacement, offsetNegatives: s.offsetNegatives, cScale: s.cScale, cOffset: s.cOffset
	})))
	const {lonBounds, latBounds} = useCoordBounds()
	const {xIdx, yIdx} = useAxisIndices()
	const valueScales = useValueScales()
	const meshes: THREE.Mesh[] = useMemo(() =>{
		const meshes = []
		const xSteps = dataShape[xIdx];
		const ySteps = dataShape[yIdx];
		const isSphere = plotType == "sphere";
		const aspect = shape.y/shape.x;
		for (const [transectID, transect] of Object.entries(transects)){
			const {normal, uv, color} = transect
			if (normal.z != 1) break; // It should never be, but just in case, flat versions only do time. Skip all of these.
			// Flat markers are thin boxes so they stick out on both sides of the plot
			const geometry = isSphere ? new THREE.PlaneGeometry(1, 1) : new THREE.BoxGeometry(1, 1, 0.002)
			// Color from 0-255 to 0-1 range
			const thisColor = color.map((c: number) => Math.pow((c/255), 2.2)) // Gamma correct the color
			const material = new THREE.MeshBasicMaterial({color: new THREE.Color(...thisColor)});
			material.side = THREE.DoubleSide; // For flipY or to see it on otherside of sphere after clipping values
			material.needsUpdate = true;
			const mesh = new THREE.Mesh(geometry, material)
			let position: THREE.Vector3;
			const uvX = (Math.floor(uv.x * xSteps)+0.5)/xSteps;
			const uvY = (Math.floor(uv.y * ySteps)+0.5)/ySteps;
			if (isSphere){
				const thisUV = new THREE.Vector2(uvX, flipY ? 1 - uvY : uvY)
				const sphereUV = uvToSphere(thisUV, latBounds, lonBounds)
				const xScale = (lonBounds[1] - lonBounds[0]) / xSteps;
				const yScale = Math.abs(latBounds[1] - latBounds[0]) / ySteps;
				const xScaler = Math.cos((sphereUV.y - 0.5) * Math.PI);
				position = remapToXYZ(sphereUV)	
				// Rotate the plane where position is also normal vector
				mesh.lookAt(position.x, position.y, position.z)
				mesh.name = transectID
				mesh.userData.normal = position.clone()
				geometry.scale(xScale*xScaler, yScale, 1)
			}
			else{
				const sqScale = 2/xSteps
				const posX = (uvX-0.5)*2;
				const posY = (uvY-0.5)*2*aspect;
				position = new THREE.Vector3(posX, posY, 0)
				geometry.scale(sqScale,sqScale,1)
			}
			mesh.position.set(position.x, position.y, position.z)			
			meshes.push(mesh)
		}
		return meshes
	}, [transects, plotType, latBounds, lonBounds])

	useEffect(() => {
		if (plotType != "sphere") return
		const {minVal, maxVal} = valueScales
		const displaceZero = offsetNegatives ? 0 : -minVal / (maxVal - minVal)
		meshes.forEach(mesh => {
			const transect = transects[mesh.name]
			if (!transect) return
			const {data} = transect
			const value = data[Math.floor(animProg * data.length)]
			let radius = 1 // NaNs stay on the undisplaced sphere
			if (Number.isFinite(value)) {
				const normVal = (value - minVal) / (maxVal - minVal)
				const strength = THREE.MathUtils.clamp(normVal * cScale + cOffset, 0, 0.995)
				radius += (strength - displaceZero) * displacement
			}
			mesh.position.copy(mesh.userData.normal).multiplyScalar(radius)
			mesh.scale.setScalar(Math.abs(radius)) 
		})
	}, [meshes, plotType, animProg, valueScales, displacement, offsetNegatives, cScale, cOffset])
	useEffect(() => {
		return () => {
			meshes.forEach(mesh => {
				mesh.geometry.dispose()
				//@ts-ignore TS thiunks this is a different material type
				mesh.material.dispose()
			});
		};}, [meshes]
	);
	return (
	<>
		{meshes.map((mesh, idx) => <primitive key={idx} object={mesh}/>)}
	</>
	)
}

export const ColumnMeshes = () => {
	const {transects, dataShape, remapTexture} = useGlobalStore(useShallow(s => s))
	const {plotType} = usePlotStore(useShallow(s => s))
	const {xIdx, yIdx, zIdx} = useAxisIndices()
	const meshes: THREE.Mesh[] = useMemo(()=>{
		const meshes: THREE.Mesh[] = []
		const originalXSteps = dataShape[xIdx]; // Need this because it messes up the depthScale after repro
		const xSteps = remapTexture 
						? remapTexture.image.width 
						: dataShape[xIdx];
		const ySteps = remapTexture
						? remapTexture.image.height 
						: dataShape[yIdx];
		const zSteps = dataShape[zIdx];
		const aspectRatio = ySteps/xSteps; // This is not aspect ratio
		const depthRatio = zSteps/originalXSteps;
		for (const [_transectID, transect] of Object.entries(transects)){
			const {normal, uv, color} = transect
			const position = normalToPos(uv, normal, {aspectRatio,depthRatio}, {xSteps, ySteps, zSteps})
			const meshScale = normalToScale(normal, {aspectRatio, depthRatio}, {xSteps, ySteps, zSteps})
			const thisColor = color.map((c: number) => Math.pow((c/255), 2.2)) // Gamma correct the color
			const material = new THREE.MeshBasicMaterial({color: new THREE.Color(...thisColor)})
			let geometry = new THREE.BoxGeometry(1,1,1)
			geometry.scale(...meshScale.toArray())
			const mesh = new THREE.Mesh(geometry, material)
			mesh.position.copy(position)
			meshes.push(mesh)
		}
		return meshes

	},[transects, plotType])
	useEffect(() => {
		return () => {
			meshes.forEach(mesh => {
				mesh.geometry.dispose()
				//@ts-ignore TS thiunks this is a different material type
				mesh.material.dispose()
			});
		};}, [meshes]
	);
  return (
	<>
		{meshes.map((mesh, idx) => <primitive key={idx} object={mesh}/>)}
	</>
  )
}
