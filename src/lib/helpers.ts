'use client';
import * as THREE from 'three'
import { useCacheStore } from '@/stores/CacheStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { useZarrStore } from '@/stores/ZarrStore';
import { decompressSync } from 'fflate';
import { copyChunkToArray } from '@/data/zarr/utils';
import { getNCDims } from '@/data/zarr/NCGetters';
import { GetZarrDims } from '@/data/zarr/ZarrLoaderLRU';
import { getGTDims } from '@/data/zarr/GTGetters';
import { useAnalysisStore } from '@/stores/AnalysisStore';

export type TypedArray =
  | Float32Array | Float64Array
  | Int8Array | Uint8Array | Uint8ClampedArray
  | Int16Array | Uint16Array
  | Int32Array | Uint32Array;

export type TypedArrayBufferLike = 
  | Uint8Array<ArrayBufferLike> | Int16Array<ArrayBufferLike> 
  | Float16Array<ArrayBufferLike>  | Float32Array<ArrayBufferLike> 
  | Int32Array<ArrayBufferLike> | Uint32Array<ArrayBufferLike> 
  | Float32Array<ArrayBufferLike> | Float64Array<ArrayBufferLike>

export function parseTimeScale(units:string){
  const match = units.match(/^(\w+)\s+since\s+(.+)$/i);
  if (!match) {
    throw new Error(`Invalid time unit format: expected "<unit> since <date>", got "${units}"`);
  }
  
  const [_, unit, referenceDate] = match;
  const normalizedUnit = unit.toLowerCase();
  return [normalizedUnit, referenceDate]
}  

export function parseTimeUnit(units: string | undefined): [number, number] {
    if (units === "Default"){
        return [1, 0];
    }

    if (!units || typeof units !== 'string' || units.trim() === '') {
      return [1, 0]; 
    }
    
    const [normalizedUnit, referenceDate] = parseTimeScale(units);
    
    // Map of time units to milliseconds per unit
    const unitToMilliseconds: Record<string, number> = {
      millisecond: 1,
      milliseconds: 1,
      second: 1000,
      seconds: 1000,
      minute: 60 * 1000,
      minutes: 60 * 1000,
      hour: 60 * 60 * 1000,
      hours: 60 * 60 * 1000,
      day: 24 * 60 * 60 * 1000,
      days: 24 * 60 * 60 * 1000,
    };
    // Handle singular/plural variations (e.g., "second" vs "seconds")
    const singularUnit = normalizedUnit.endsWith('s') ? normalizedUnit.slice(0, -1) : normalizedUnit;
    const effectiveUnit = unitToMilliseconds[normalizedUnit] !== undefined ? normalizedUnit : singularUnit;
    let baseDate;
    if (referenceDate.length <= 10){
      const [year, month, day] = referenceDate.split('-');
      baseDate = new Date(Date.UTC(parseInt(year),parseInt(month)-1,parseInt(day)))
    } else {
     baseDate = referenceDate ? new Date(referenceDate) : new Date();
    }
    if (!(effectiveUnit in unitToMilliseconds)) {
      throw new Error(`Unsupported time unit: "${units}". Supported units: ${Object.keys(unitToMilliseconds).join(', ')}`);
    }
    return [unitToMilliseconds[effectiveUnit], baseDate.getTime()];
}

const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];
  
export function parseLoc(input: any, units: string | undefined, verbose: boolean = false, resolution: number = 0) {
    if (!units){
      if (typeof(input) == 'bigint'){
        return input;
      } else if (typeof(input) == 'number'){
        return input?.toFixed(2);
      } else {
        return input
      }
        
    }
    if (typeof(input) === 'bigint' || units.match(/^(\w+)\s+since\s+(.+)$/i)){
      if (!units){
        return Number(input)
      }

      try{
        const [scale, offset] = parseTimeUnit(units)
        const timeStamp = Number(input) * scale;
        const date = new Date(timeStamp + offset);
        const day = date.getUTCDate();
        const month = date.getUTCMonth() + 1; // Months are 0-indexed
        const year = date.getUTCFullYear();
        const hours = date.getUTCHours();
        const mins = date.getUTCMinutes();
        const secs = date.getUTCSeconds();
        let dateStr;
        if (verbose) dateStr = `${day} ${months[month - 1]} ${year}`
        else dateStr = `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
        if (resolution > 0){
          const thisRes = Math.min(resolution, 3);
          dateStr += [
            ` ${String(hours).padStart(2, '0')}`,
            `${String(mins).padStart(2, '0')}`,
            `${String(secs).padStart(2, '0')}`].slice(0,thisRes).join(':')
        }
        return dateStr;
      }
      catch{

        return input;
      }
    }
    if ( units && units.match(/(degree|degrees|deg|°)/i) ){
        if (input !== undefined && input !== null){
          return `${Number(input).toFixed(2)}°`
        } else{
          return input
        } 
    }
    else {
        return (input !== undefined && input !== null && typeof input !== 'string') ? Number(input).toFixed(2) : input;
    }
}

export function parseUVCoords({normal,uv}:{normal:THREE.Vector3,uv:THREE.Vector2}){
  switch(true){
    case normal.z === 1:
      return [null, uv.y, uv.x]
    case normal.z === -1:
      return [null, uv.y, 1-uv.x]
    case normal.x === 1:
      return [1-uv.x, uv.y, null]
    case normal.x === -1:
      return [uv.x, uv.y, null]
    case normal.y === 1:
      return [1-uv.y, null, uv.x]
    case normal.y === -1:
      return [uv.y, null, uv.x]
    default:
      return [0,0,0]
  }
}

export function getUnitAxis(vec: THREE.Vector3) { //Takes the normal of a cube interaction to figure out which axis to move along within the data for the timeseries
  if (Math.abs(vec.x) === 1) return 2;
  if (Math.abs(vec.y) === 1) return 1;
  if (Math.abs(vec.z) === 1) return 0;
  return null;
}

export { ArrayMinMax, coarsen3DArray, calculateStrides } from './arrayMath';

export function linspace(start: number, stop: number, num: number): number[] {
    const step = (stop - start) / (num - 1);
    return Array.from({ length: num }, (_, i) => start + step * i);
  }

interface TimeSeriesInfo{
  uv:THREE.Vector2,
  normal:THREE.Vector3
}
interface arrayInfo{
  data: Uint8Array<ArrayBufferLike> | Float32Array<ArrayBufferLike>,
  shape:number[],
  stride:number[]
}

export function GetTimeSeries({uv, normal}: TimeSeriesInfo){
    const {analysisMode, analysisArray} = useAnalysisStore.getState()
    const coords = parseUVCoords({normal, uv});
    const mapDim = coords.indexOf(null); // the dimension the series runs along
    let data: ArrayLike<number>, shape: number[], stride: number[], slice: number[];
    if (analysisMode){
        const global = useGlobalStore.getState();
        data = analysisArray;
        shape = global.dataShape;
        stride = global.strides;
        slice = coords.map((c, d) => c === null ? 0 : Math.floor(c * shape[d]));
    } else {
        const { currentChunks } = useZarrStore.getState();
        const chunkRanges = [currentChunks.z, currentChunks.y, currentChunks.x];
        const textureShape = useGlobalStore.getState().dataShape;
        const chunkIdx = chunkRanges.map(([start]) => start);
        const localIdx = [0, 0, 0];
        coords.forEach((c, d) => {
            if (c === null) return;
            const voxel = Math.min(Math.floor(c * textureShape[d]), textureShape[d] - 1);
            for (let k = chunkRanges[d][0]; k < chunkRanges[d][1]; k++) {
                const probe = [...chunkIdx];
                probe[d] = k;
                const chunk = getCachedChunk(probe);
                if (!chunk) continue;
                const first = Math.round(chunk.origin[d] - chunk.sliceStart[d]); // chunk's first voxel in the texture
                if (first > voxel) break;
                chunkIdx[d] = k;
                localIdx[d] = voxel - first;
            }
        });

        const dataColumn = getChunkColumn(chunkIdx, mapDim)
        if (!dataColumn) return [];
        ({data, shape, stride} = dataColumn);
        slice = localIdx.map((i, d) => Math.min(i, shape[d] - 1));
    }

    const offset = slice.reduce((sum, s, d) => sum + s * stride[d], 0);
    return Array.from({length: shape[mapDim]}, (_, i) => data[offset + i * stride[mapDim]]);
}

function globalIndex(shape: number[], indices: number[]){
	const [_d0, d1, d2] = shape;
	const [i, j, k] = indices;
	return i * d1 * d2 + j * d2 + k;
}

export function getCRSTimeSeries(array: Uint8Array | Float16Array, TimeSeriesInfo:TimeSeriesInfo, shape: number[], CRSStrip: [number, number][]){
	// This function only ever triggers along non-z normals. 
	const {uv,normal} = TimeSeriesInfo;
	const ts = [];
	let iFac = (Math.abs(normal.x) > 0) ? uv.x : uv.y;
	if (normal.x < 0 || normal.y < 0) iFac = 1-iFac;
	const i = Math.floor(shape[0]*iFac);
	for (const thisUV of CRSStrip){
		if (thisUV[0] < 0) {ts.push(NaN); continue;}
		const j = Math.floor(thisUV[1] * shape[1]);
		const k =  Math.floor(thisUV[0] * shape[2]);
		const gIdx = globalIndex(shape, [i, j, k]);
		ts.push(array[gIdx]);
	}
	return ts;
}

function DecompressArray(compressed : Uint8Array){
	const decompressed = decompressSync(compressed)
	const floatArray = new Float16Array(decompressed.buffer)
	return floatArray
}

// owned=true guarantees the returned array isn't referenced by the cache, so its buffer can be transferred to a worker
export function GetCurrentArray(overrideStore?: string, overrideVariable?: string, owned=false){
  const { variable, is4D, idx4D, initStore, strides, dataShape }= useGlobalStore.getState()
  const { arraySize, currentChunks, ndSlices } = useZarrStore.getState()
  const {cache} = useCacheStore.getState();
  const store = overrideStore ? overrideStore : initStore
  const thisVar = overrideVariable?? variable
  const scalarIndices = (ndSlices && ndSlices.length > 0) ? ndSlices.filter(s => typeof s === "number").join("_") : (idx4D ?? "");
  const cacheBase = scalarIndices !== "" ? `${store}_${thisVar}_${scalarIndices}` : `${store}_${thisVar}`;
  if (cache.has(cacheBase)){
      const chunk = cache.get(cacheBase)
      const compressed = chunk?.compressed
      const thisData = compressed ? DecompressArray(chunk.data) : owned ? chunk.data.slice() : chunk.data
			return thisData
  }
  else{
    const typedArray = new Float16Array(arraySize)
    const [xStartIdx, xEndIdx] = currentChunks.x
    const [yStartIdx, yEndIdx] = currentChunks.y
    const [zStartIdx, zEndIdx] = currentChunks.z

    for (let z = zStartIdx; z < zEndIdx; z++) {
      for (let y = yStartIdx; y < yEndIdx; y++) {
        for (let x = xStartIdx; x < xEndIdx; x++) {
          const chunkID = `z${z}_y${y}_x${x}`
          const cacheName = `${cacheBase}_chunk_${chunkID}`
          const chunk = cache.get(cacheName)
          if (!chunk) continue;
          const compressed = chunk.compressed
          const thisData = compressed ? DecompressArray(chunk.data) : chunk.data
          copyChunkToArray(
            thisData,
            chunk.shape,
            chunk.stride,
            typedArray,
            dataShape,
            strides as [number, number, number], 
            chunk.origin || [0, 0, 0],
            chunk.sliceStart || [0, 0, 0]
          )
        }
      }
    }
    return typedArray
  }
}

function getCacheBase(overrideStore?: string, overrideVariable?: string){
	const { variable, idx4D, initStore } = useGlobalStore.getState()
	const { ndSlices } = useZarrStore.getState()
	const scalarIndices = ndSlices?.length ? ndSlices.filter(s => typeof s === "number").join("_") : (idx4D ?? "")
	return [overrideStore ?? initStore, overrideVariable ?? variable, scalarIndices].filter(part => part !== "").join("_")
}


export function GetZChunk(zElement: number){
	const { currentChunks } = useZarrStore.getState()
	const { cache } = useCacheStore.getState()
	const cacheBase = getCacheBase()
	if (cache.has(cacheBase)) return { zChunk: currentChunks.z[0], zStart: 0 }
	for (let z = currentChunks.z[0]; z < currentChunks.z[1]; z++) {
		const chunk = cache.get(`${cacheBase}_chunk_z${z}_y${currentChunks.y[0]}_x${currentChunks.x[0]}`)
		if (!chunk) continue
		const zStart = Math.floor(chunk.origin[0] - chunk.sliceStart[0])
		if (zElement >= zStart && zElement < zStart + chunk.shape[0]) return { zChunk: z, zStart }
	}
	return { zChunk: currentChunks.z[0], zStart: 0 }
}

// Returns every z slice of one z chunk as [depth, y, x]. If the whole array is cached, returns all of it.
export function GetCurrentSlice(zChunk: number, overrideStore?: string, overrideVariable?: string){
	const { strides, dataShape } = useGlobalStore.getState()
	const { currentChunks } = useZarrStore.getState()
	const { cache } = useCacheStore.getState()
	const cacheBase = getCacheBase(overrideStore, overrideVariable)
	if (cache.has(cacheBase)){
		const chunk = cache.get(cacheBase)
		return chunk.compressed ? DecompressArray(chunk.data) : chunk.data
	}
	let slab = new Float16Array(0)
	for (let y = currentChunks.y[0]; y < currentChunks.y[1]; y++) {
		for (let x = currentChunks.x[0]; x < currentChunks.x[1]; x++) {
			const chunk = cache.get(`${cacheBase}_chunk_z${zChunk}_y${y}_x${x}`)
			if (!chunk) continue
			if (!slab.length) slab = new Float16Array(chunk.shape[0] * dataShape[1] * dataShape[2])
			const [originZ] = chunk.origin
			const [, startY, startX] = chunk.sliceStart
			const thisData = chunk.compressed ? DecompressArray(chunk.data) : chunk.data
			copyChunkToArray(thisData, chunk.shape, chunk.stride, slab, [chunk.shape[0], dataShape[1], dataShape[2]],
				strides, chunk.origin, [originZ, startY, startX])
		}
	}
	return slab
}

function getCachedChunk([z, y, x]: number[]){
    const { variable, idx4D, initStore } = useGlobalStore.getState()
    const { ndSlices } = useZarrStore.getState();
    const scalarIndices = ndSlices?.length ? ndSlices.filter(s => typeof s === "number").join("_") : (idx4D ?? "");
    const cacheBase = [initStore, variable, scalarIndices].filter(part => part !== "").join("_");
    const cacheName = `${cacheBase}_chunk_z${z}_y${y}_x${x}`;
    const chunk = useCacheStore.getState().cache.get(cacheName);
    return chunk as { data: any, shape: number[], stride: number[], origin: number[], sliceStart: number[] } | undefined;
}

// chunkIdx is the chunk index per dim [z, y, x]; the entry for mapDim is ignored, as that dim is walked in full
function getChunkColumn(chunkIdx: number[], mapDim: number){
    const { currentChunks } = useZarrStore.getState();
    const [chunkStart, chunkEnd] = currentChunks[(['z', 'y', 'x'] as const)[mapDim]];
    const chunks = Array.from({ length: chunkEnd - chunkStart }, (_, i) => {
        const chunk = getCachedChunk(chunkIdx.map((idx, d) => d === mapDim ? chunkStart + i : idx));
        if (!chunk) throw new Error(`Chunk ${chunkStart + i} along dim ${mapDim} not found in cache`);
        return chunk;
    });
    if (chunks.length === 0) return undefined;
    const outShape = [...chunks[0].shape];
    outShape[mapDim] = chunks.reduce((total, c) => total + c.shape[mapDim], 0);
    const outStride = [outShape[1] * outShape[2], outShape[2], 1];
    const out = new chunks[0].data.constructor(outShape[0] * outShape[1] * outShape[2]);

    let offset = 0;
    for (const { data, shape, stride } of chunks) {
        const base = offset * outStride[mapDim];
        for (let z = 0; z < shape[0]; z++) {
            for (let y = 0; y < shape[1]; y++) {
                const src = z * stride[0] + y * stride[1];
                const dst = base + z * outStride[0] + y * outStride[1];
                if (stride[2] === 1) {
                    out.set(data.subarray(src, src + shape[2]), dst); // contiguous row: copy in one go
                } else {
                    for (let x = 0; x < shape[2]; x++) out[dst + x] = data[src + x * stride[2]];
                }
            }
        }
        offset += shape[mapDim];
    }

    return { data: out, shape: outShape, stride: outStride };
}

export async function GetDimInfo(variable:string){
  const {useNC, useGT} = useZarrStore.getState()
  if (useGT) return getGTDims(variable)
  if (useNC) return getNCDims(variable)
  else return GetZarrDims(variable)
}      

export function HandleKernelNums(e: string){
  const newVal = parseInt(e);
  if (newVal % 2 == 0){
    return Math.max(1, newVal - 1)
  }
  else{
    return newVal
  }
}


export function deg2rad(deg: number){
  return deg*Math.PI/180;
}

export function normalize(val: number | null | undefined, min:number, max:number){
  if (!val && val !=0) return undefined;
  return (val-min)/(max-min)
}

export function denormalize(  norm: number | null | undefined,  min: number,  max: number) {
  if (!norm && norm !== 0) return undefined;
  return norm * (max - min) + min;
}

export function coarsenFlatArray(
  array: any,
  factor: number
) {
  const offset = Math.floor(factor/2);
  const output = [];
  for ( let i = offset; i < array.length-offset; i += factor){
    output.push(array[i])
  }
  return output
}

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

export function findClosest(arr: ArrayLike<number | bigint>, target:number): [number | bigint, number] {
  let closest = arr[0];
  let minDiff = Math.abs(target - Number(closest));
  let idx = 0;
  for (let i = 1; i < arr.length; i++) {
    const diff = Math.abs(target - Number(arr[i]));
    if (diff < minDiff) {
      minDiff = diff;
      closest = arr[i];
      idx = i;
    }
  }
  return [closest, idx];
}
