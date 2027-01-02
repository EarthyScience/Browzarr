"use client";
import { useAnalysisStore } from '@/stores/AnalysisStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { usePlotStore } from '@/stores/PlotStore';
import { useDimAxis } from '@/hooks';
import { useFrame } from '@react-three/fiber';
import proj4, { Converter } from 'proj4';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { useShallow } from 'zustand/shallow';
import { sampleCRS } from '@/gpu/textures/ProjectionUtils';
import { createBorderMaterial } from '@/gpu/tsl/borders';
import { uniformUpdater } from '@/gpu/tsl/utils/uniformUpdater';

function toSegments(coords: [number, number][], toXYZ: (lon:number, lat:number)=>THREE.Vector3, span = 1.) {
    const segments: THREE.Vector3[][] = [[]];
    let prevLon: number | null = null;
    for (const [lon, lat] of coords) {
        const newPos = toXYZ(lon, lat)
        if (!Number.isFinite(newPos.x) || !Number.isFinite(newPos.y)) { // Outside the projection's domain
            segments.push([]);
            prevLon = null;
            continue;
        }
        const newLon = newPos.x
        if (prevLon !== null && Math.abs(newLon - prevLon) > span) {
            segments.push([]); // jump detected -> start new line
            prevLon = newLon;
            continue;
        }
        segments[segments.length - 1].push(newPos);
        prevLon = newLon;
    }
    return segments.filter(seg => seg.length > 1);
}

function Reproject([x, y] : [number, number], xBounds: [number, number], yBounds: [number, number], proj : Converter | undefined){
    const {remapTexture, remapBorders, flipY} = useGlobalStore.getState()
	let [newX, newY] = [x, y];
	if (remapTexture && proj){
        [newX, newY]= proj.forward([x,y])
    }
    newX = (newX-xBounds[0])/(xBounds[1]-xBounds[0]);
    newY = (newY-yBounds[0])/(yBounds[1]-yBounds[0]);
    newY = (flipY && (remapBorders && !remapTexture)) ? 1 - newY : newY;  // Don't flip after reprojection when using irregular grid
    // newY = 1-newY
    if (remapBorders && !remapTexture){
        const [newV, _valid] = sampleCRS(remapBorders, newX, newY)
        newX = newV.x;
        newY = newV.y;
    }
    newX -= 0.5
    newX *= 2;
    newY -= 0.5;
    
    return [newX, newY, 0] // I don't know why y is still half x 2 (which was for the original lat/lon aspect) also works for new CRS
}

function Spherize([lon, lat] : [number, number]){
    const radLat = lat*Math.PI/180;
    const radLon = lon*Math.PI/180;
    const radius = 1.001;
    const x = Math.cos(radLat) * Math.cos(radLon);
    const y = Math.sin(radLat);
    const z = Math.cos(radLat) * Math.sin(radLon);
    return [x * radius, y * radius, z * radius]
}

function wrapLon(lon: number, bounds: [number, number], bypass?:boolean) {
    if (bypass) return lon;
    const span = 360;
    const start = (bounds[0] + bounds[1]) / 2 - span / 2; // Centered on the plot so uncropped borders extend both ways
    return ((lon - start) % span + span) % span + start;
}

function Borders({features}:{features: any}){
    const { plotType, destCRS } = usePlotStore(useShallow(s => ({
        plotType:s.plotType, destCRS:s.destCRS
    })))
    const {axisDimArrays, remapTexture, remapBorders } = useGlobalStore(useShallow(s => ({
        axisDimArrays:s.axisDimArrays, remapTexture:s.remapTexture, remapBorders:s.remapBorders
    })))
    const {xArray, yArray} = useDimAxis()
    const [xBounds, yBounds] = useMemo(()=>{ 
        const minX = xArray[0]
        const maxX = xArray.at(-1) as number
		const minY = yArray[0]
        const maxY = yArray.at(-1) as number
        const dx = (maxX - minX) / (xArray.length - 1) / 2  // Pad by half a cell to match shader bounds (useCoordBounds)
        const dy = (maxY - minY) / (yArray.length - 1) / 2
        return [[minX - dx, maxX + dx] as [number, number], [minY - dy, maxY + dy] as [number, number]]
    },[axisDimArrays, xArray, yArray ])
    const spherize = plotType ==='sphere'
    function toXYZ(lon: number, lat: number){
        const [x, y, z] = spherize
        ? Spherize([ -lon, lat])
        : Reproject([wrapLon(lon, xBounds, Boolean(remapTexture)), lat],xBounds,yBounds, proj);
        
        return new THREE.Vector3(x, y, z);
    }
	const proj = useMemo(()=>{
		try{
			const proj = proj4('EPSG:4326', destCRS as string)
			return proj
		} catch (err) {
			return undefined
		}
	},[destCRS])

    // A seam jump spans the whole globe, which is wider than the plot for regional data
    const isLonLat = !spherize && !remapTexture && !remapBorders
    const seamSpan = isLonLat ? 360 / Math.abs(xBounds[1] - xBounds[0]) : 1

    const lineShaderMat = useMemo(() => createBorderMaterial(), [])
    const lineGeometries:THREE.BufferGeometry<THREE.NormalBufferAttributes, THREE.BufferGeometryEventMap>[] = useMemo(() => {
    	return features.flatMap((feature: any, i: number) => {
			const lines: THREE.BufferGeometry<THREE.NormalBufferAttributes, THREE.BufferGeometryEventMap>[] = [];
			if (feature.geometry.type === 'LineString') {
				const segments = toSegments(feature.geometry.coordinates, toXYZ, seamSpan);
                segments.forEach(points => {
                    const positions = new Float32Array(points.length * 3);
                    points.forEach((p, i) => positions.set([p.x, p.y, p.z], i * 3));
                    const geometry = new THREE.BufferGeometry();
                    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
                    lines.push(geometry);
                });
			} else if (feature.geometry.type === 'MultiPolygon') {
				const islands = feature.geometry.coordinates;
				islands.forEach((island: number[][][], idx: number) => {
					island.forEach((ring) => {
						const segments = toSegments(ring as [number, number][], toXYZ, seamSpan);
                        segments.forEach(points => {
                            const positions = new Float32Array(points.length * 3);
                            points.forEach((p, i) => positions.set([p.x, p.y, p.z], i * 3));
                            const geometry = new THREE.BufferGeometry();
                            geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
                            lines.push(geometry);
                        });
					});
					
				});
			} else {
				const polygons =
					feature.geometry.type === 'Polygon'
					? [feature.geometry.coordinates]
					: feature.geometry.coordinates;
				polygons.forEach((polygon: number[][][]) => {
					polygon.forEach((ring: number[][]) => {
                        const segments = toSegments(ring as [number, number][], toXYZ, seamSpan);
                        segments.forEach(points => {
                            const positions = new Float32Array(points.length * 3);
                            points.forEach((p, i) => positions.set([p.x, p.y, p.z], i * 3));
                            const geometry = new THREE.BufferGeometry();
                            geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
                            lines.push(geometry);
                        });
					});
			});
        }
        return lines;
    });
    }, [features, spherize, xBounds, remapTexture, remapBorders, yBounds]);

    const lines = useMemo(() => {
        const results: any[] = []
            lineGeometries.forEach((geom: THREE.BufferGeometry, idx: number) => {
                const line = new THREE.Line(geom, lineShaderMat);
                    results.push(<primitive key={`border-${idx}`} object={line} />);
            });
            return results
    }, [lineGeometries, lineShaderMat, spherize]);
    // --- CLEANUP --- //
    useEffect(()=>()=>{ lineShaderMat.dispose() },[lineShaderMat])
	useEffect(()=>()=>{ lineGeometries.map(val => val.dispose()) },[lineGeometries])
    return (
        <>
            {lines}
        </>
    )
}
const CountryBorders = () => {
    const [coastLines, setCoastLines] = useState<any>(null)
    const [borders, setBorders] = useState<any>(null)
    const [swapSides, setSwapSides] = useState<boolean>(false)

    const {dataShape, shape, borderCompatible} = useGlobalStore(useShallow(s => ({
        dataShape: s.dataShape, shape: s.shape, borderCompatible: s.borderCompatible
    })))
    const {zRange, plotType, showBorders, timeScale, pointSize, useBorderTexture, is360Deg} = usePlotStore(useShallow(s => ({
        zRange: s.zRange, plotType: s.plotType, showBorders: s.showBorders, timeScale: s.timeScale, 
        pointSize: s.pointSize, useBorderTexture: s.useBorderTexture, is360Deg: s.is360Deg
    })))
    const {analysisMode, analysisDim:axis} = useAnalysisStore(useShallow(s => s))
    const groupRef = useRef<THREE.Group>(null)
    const spherize = plotType === 'sphere';
    useFrame(({camera})=>{
        const group = groupRef.current
        if (spherize || !group) return;
        // Viewing direction in data space, so the borders stay on the near side of a transformed plot
        const viewDir = camera.getWorldDirection(new THREE.Vector3())
            .transformDirection(group.matrixWorld.clone().invert())
        setSwapSides(viewDir.z > 0)
    })
    useEffect(()=>{
        fetch('./ne_110m_coastline.json')
        .then(res => res.json())
        .then(data => setCoastLines(data.features));

        fetch('./ne_110m_admin_0_countries.json')
        .then(res => res.json())
        .then(data => setBorders(data.features));
    },[])

    const isPC = plotType == 'point-cloud'
    const isFlatMap = plotType == "flat"
    const timeRatio = isPC ? dataShape[0]/dataShape[2] :  Math.max(dataShape[0]/dataShape[2],2)
    const depthRatio = (shape && shape.x > 0) ? dataShape[0]/dataShape[2] * timeScale : 1;
    const globalScale = isPC ? dataShape[2]/500 : 1
    const depthScale = isPC ? depthRatio : timeRatio/2
    const aspectRatio = (shape && shape.y > 0) ? (shape.x / shape.y) : 1;
    uniformUpdater();
    if (!borderCompatible) return null; // e.g. bigint coords on x/y
    return(
        <group
            ref={groupRef}
            scale={[globalScale, globalScale * (spherize ? 1 : (2 / aspectRatio)), globalScale]}
        >
            <group 
                visible={showBorders && !useBorderTexture && (!analysisMode || !axis)}
                position={(spherize || isFlatMap) ? [0,0,(isFlatMap ? (swapSides ? -0.001 : 0.001) : 0)] : [0, 0, swapSides ? zRange[0]*(depthScale) : zRange[1]*(depthScale)]} // I don't know what value to use here. THis seems okay but not perfect
                rotation={[0, 0, 0]} 
            >
                {coastLines && <Borders features={coastLines} />}
                {borders && <Borders features={borders} />}
            </group>
        </group>
    )
}

export { CountryBorders };

