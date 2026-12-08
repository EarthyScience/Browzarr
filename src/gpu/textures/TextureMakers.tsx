//This File will have functions converting the array information into 2D or 3D textures that we will pass to the corresponding 2D or 3D object
import { GetCurrentArray, TypedArray, TypedArrayBufferLike } from '@/lib/helpers';
import { useGlobalStore } from '@/stores/GlobalStore';
import { useAnalysisStore } from '@/stores/AnalysisStore';
import * as THREE from 'three';
import * as u from '@/gpu/tsl/utils/uniforms';
import { getPool } from '@/workers/pool';

interface Array {
    data: TypedArray | TypedArrayBufferLike;
    shape: number[];
}

// Swap in the new coarse texture before disposing the old one, so nothing samples a destroyed texture.
function swapCoarse(tex?: THREE.Data3DTexture){
	const prev = useGlobalStore.getState().coarseVolume;
	u.coarseVolume.value = tex ?? u.coarsePlaceholder;
	useGlobalStore.setState({coarseVolume: tex});
	if (prev && prev !== tex) prev.dispose();
}

let coarseGen = 0;	// Increments per call; older results that finish late are dropped
export async function handleCoarse(){
	const gen = ++coarseGen;
	const {textureData, dataShape, strides, bivariate, setStatus} = useGlobalStore.getState();
	// Bricks are only used by the volume renderer, so skip 2D and effectively-flat (a dimension of 1) data
	const isVolume = dataShape.length === 3 && !dataShape.includes(1);
	const shouldReduce = isVolume && dataShape.some(num => num >= 256);
	if (!shouldReduce || !textureData){
		swapCoarse(undefined);
		setStatus(null);	
		return;
	}
	setStatus("Optimizing large volume...")
	const u16 = textureData instanceof Uint16Array;
	try {
		const {data, shape, kernel, array, error} = await getPool().dispatch('coarseVolume', {
			array:textureData,
			origShape: dataShape as [number, number, number],
			origStrides: strides as [number, number, number],
      nComp: bivariate ? 2 : 1}, [textureData.buffer]	
		)
		if (gen !== coarseGen) return;	// A newer load owns textureData now
		useGlobalStore.setState({textureData:array})	// Restore the transferred buffer, even if coarsening failed
		if (!data) throw new Error(error);
		const coarseText = new THREE.Data3DTexture(data, shape[2], shape[1], shape[0]);
        coarseText.format = bivariate ? THREE.RGBAFormat : THREE.RGFormat;	// RGBA = [minA, maxA, minB, maxB]
		coarseText.minFilter = THREE.NearestFilter;
		coarseText.magFilter = THREE.NearestFilter;
		coarseText.type = u16 ? THREE.HalfFloatType : THREE.UnsignedByteType
		coarseText.needsUpdate = true;
		u.coarseKernel.value.set(kernel[2], kernel[1], kernel[0])	// [z,y,x] -> (x,y,z)
		u.coarseShape.value.set(shape[2], shape[1], shape[0])
		swapCoarse(coarseText)
	} catch (e) {
		console.error("Coarse volume failed, rendering without bricks:", e)
		if (gen === coarseGen) swapCoarse(undefined);
	} finally {
		if (gen === coarseGen) setStatus(null)
	}
}

async function StoreData(parts: (TypedArray | TypedArrayBufferLike)[], valueScales: {maxVal: number, minVal: number}, useF16=false){
	const { setTextureData } = useGlobalStore.getState()
	const pool = getPool();
	// Offsets must be read before dispatch, since transferring detaches each part
	const offsets: number[] = [];
	let total = 0;
	for (const part of parts) { offsets.push(total); total += part.length; }
	// Convert all parts in parallel on the worker pool
	const results = await Promise.all(parts.map(part =>
		pool.dispatch("textureData", {array: part as Float16Array, valueScales, useF16}, [part.buffer])
	));
	// Stitch the converted parts back into one array
	const textureData = useF16 ? new Uint16Array(total) : new Uint8Array(total);
	results.forEach(({textureData: part}, i) => textureData.set(part, offsets[i]));
	coarseGen++;
	setTextureData(textureData)
}

export function CreateTexture(shape: number[], data?: Uint8Array | Uint16Array, useF16=false) : THREE.DataTexture[] | THREE.Data3DTexture[] | undefined {
  const {textureArrayDepths, bivariate} = useGlobalStore.getState()
  const textureData = data ?? useGlobalStore.getState().textureData
  if (!textureData) return;

  const numComponents = bivariate ? 2 : 1;
  const format = bivariate ? THREE.RGFormat : THREE.RedFormat;
  if (shape.length == 2){
    const width = shape[1];
    const height = shape[0];
    const chunkSize = {
        y: Math.floor(height / textureArrayDepths[1]),
        x: Math.floor(width / textureArrayDepths[2]),
        z: 1
    };
    const chunkData = chunkArray(textureData as Uint8Array, {y:height, x:width, z:1}, chunkSize, useF16, numComponents)
    const chunks = []
    for (const chunk of chunkData){
        const texture = new THREE.DataTexture(
            chunk.data,
            chunk.dims.x,
            chunk.dims.y,
            format,
            useF16 ? THREE.HalfFloatType : THREE.UnsignedByteType
        );
        texture.needsUpdate = true;
        chunks.push(texture)
    }
    return chunks
  } else {
    const [lz,ly,lx] = shape
    const chunkSize = {
        z: Math.floor(lz / textureArrayDepths[0]),
        y: Math.floor(ly / textureArrayDepths[1]),
        x: Math.floor(lx / textureArrayDepths[2])
    };
    const chunkData = chunkArray(textureData, {z:lz, y:ly, x:lx}, chunkSize, useF16, numComponents)
    const chunks = []
    for (const chunk of chunkData){   
        const volTexture = new THREE.Data3DTexture(chunk.data, chunk.dims.x, chunk.dims.y, chunk.dims.z);
        volTexture.format = format;
        volTexture.minFilter = THREE.NearestFilter;
        volTexture.magFilter = THREE.NearestFilter;
		    volTexture.type = useF16 ? THREE.HalfFloatType : THREE.UnsignedByteType
        volTexture.needsUpdate = true;
        chunks.push(volTexture)
    }
    return chunks
  }
}

export async function createDataTexture(){
  const { dataShape, bivariate, valueScales, useF16Textures, setMainTextures} = useGlobalStore.getState();
  if (bivariate){
    storeBivariate(valueScales, useF16Textures);
  }
  else{
    const dataArray = GetCurrentArray(undefined, undefined, true);
    await StoreData(splitForWorkers(dataArray as Float16Array | Float32Array), valueScales[0], useF16Textures);
  }
  const textures = CreateTexture(dataShape, undefined, useF16Textures);
  if (textures) u.setMapTextures(textures); 
  setMainTextures(textures);
  handleCoarse();
}

export async function ArrayToTexture(array: Array, valueScales: {maxVal: number, minVal: number}, useF16=false): Promise<THREE.Data3DTexture[] | THREE.DataTexture[]>{
    await StoreData([array.data], valueScales, useF16);
    const textures = CreateTexture(array.shape, undefined, useF16)
    handleCoarse();
    return textures as THREE.Data3DTexture[] | THREE.DataTexture[];
}

// Flips useF16Textures and rebuilds the current textures (analysis result or loaded data) at the new bit depth
export async function toggleTextureBitDepth(){
	const {useF16Textures, dataShape, valueScales, setStatus, setMainTextures} = useGlobalStore.getState();
	const {analysisMode, analysisArray} = useAnalysisStore.getState();
	useGlobalStore.setState({useF16Textures: !useF16Textures});
	setStatus("Converting...");
	if (analysisMode){
		const textures = await ArrayToTexture({data: analysisArray.slice(), shape: dataShape}, valueScales[0], !useF16Textures);
		if (textures) u.setMapTextures(textures);
		setMainTextures(textures);
	} else await createDataTexture();
}

// export async function storeBivariate(valueScales: {minVal: number, maxVal: number}[], useF16=false){
// 	const {variable, variable2, shareScale, dataShape, setTextureData} = useGlobalStore.getState();
// 	const pool = getPool();
// 	const dataLength = dataShape.reduce((a, b) => a * b , 1)
//   	let textureData: Uint8Array<ArrayBufferLike> | Uint16Array<ArrayBufferLike> = useF16 
//   		? new Uint16Array(dataLength * 2) 
// 		: new Uint8Array(dataLength * 2)
// 	const variables = [variable, variable2];
// 	const absoluteScales = {
// 		minVal: Math.min(valueScales[0].minVal, valueScales[1].minVal),
// 		maxVal: Math.max(valueScales[0].maxVal, valueScales[1].maxVal)
// 	}
// 	for (const [idx, thisVar] of variables.entries()) {
// 		const array = GetCurrentArray(undefined, thisVar);
// 		const theseScales = shareScale ? absoluteScales : valueScales[idx];
// 		const result = await pool.dispatch("biTextureData", {
// 			array, textureData, valueScales: theseScales, idx, dataLength, useF16
// 		},[array.buffer, textureData.buffer]);
// 		textureData = result.textureData; // reassign before next iteration
// 	}
// 	setTextureData(textureData)
// }

export function storeBivariate(valueScales: {minVal: number, maxVal: number}[], useF16=false){
	const {variable, variable2, shareScale, dataShape, setTextureData} = useGlobalStore.getState();
	const dataLength = dataShape.reduce((a, b) => a * b , 1)
	const textureData = useF16 ? new Uint16Array(dataLength * 2) : new Uint8Array(dataLength * 2)
	const variables = [variable, variable2];
	const absoluteScales = {
		minVal: Math.min(valueScales[0].minVal, valueScales[1].minVal),
		maxVal: Math.max(valueScales[0].maxVal, valueScales[1].maxVal)
	}
	variables.forEach((thisVar, idx) =>{
		const array = GetCurrentArray(undefined, thisVar);
		const {minVal, maxVal} = shareScale ? absoluteScales : valueScales[idx];
        const invRange = 1 / (maxVal - minVal)
        if (useF16) {
            const nanHalf = THREE.DataUtils.toHalfFloat(NaN)
            for (let i = 0, j = idx; i < dataLength; i++, j += 2) {
                const normed = (array[i] - minVal) * invRange
                textureData[j] = normed !== normed ? nanHalf : THREE.DataUtils.toHalfFloat(normed)
            }
        } else {
            const scale = 254 * invRange
            for (let i = 0, j = idx; i < dataLength; i++, j += 2) {
                const scaled = (array[i] - minVal) * scale
                textureData[j] = scaled !== scaled ? 255 : scaled < 0 ? 0 : scaled > 254 ? 254 : scaled
            }
        }
	})
	coarseGen++;
	setTextureData(textureData)
}

function chunkArray(
  arr: Uint8Array | Uint16Array,
  dims: { z?: number; y: number; x: number },
  chunkSize: { z?: number; y: number; x: number },
  useF16 = false,
  numComponents = 1
): { data: Uint8Array | Uint16Array; dims: { x: number; y: number; z: number } }[] {
  const dz = dims.z ?? 1;
  const csz = chunkSize.z ?? dz; // one chunk deep if z not given

  const chunks: { data: Uint8Array | Uint16Array; dims: { x: number; y: number; z: number } }[] = [];

  const sourceStride = {
    z: dims.y * dims.x * numComponents,
    y: dims.x * numComponents
  };

  const numChunksZ = Math.ceil(dz / csz);
  const numChunksY = Math.ceil(dims.y / chunkSize.y);
  const numChunksX = Math.ceil(dims.x / chunkSize.x);

  for (let cz = 0; cz < numChunksZ; cz++) {
    for (let cy = 0; cy < numChunksY; cy++) {
      for (let cx = 0; cx < numChunksX; cx++) {
        const startZ = cz * csz;
        const startY = cy * chunkSize.y;
        const startX = cx * chunkSize.x;

        const endZ = Math.min(startZ + csz, dz);
        const endY = Math.min(startY + chunkSize.y, dims.y);
        const endX = Math.min(startX + chunkSize.x, dims.x);

        const rowLength = endX - startX;
        const chunkDepth = endZ - startZ;
        const chunkHeight = endY - startY;

        if (chunkDepth <= 0 || chunkHeight <= 0 || rowLength <= 0) continue;

        const rowElements = rowLength * numComponents;

        const chunk = useF16
          ? new Uint16Array(chunkDepth * chunkHeight * rowElements)
          : new Uint8Array(chunkDepth * chunkHeight * rowElements);
        let chunkOffset = 0;

        for (let z = startZ; z < endZ; z++) {
          for (let y = startY; y < endY; y++) {
            const rowOffset = z * sourceStride.z + y * sourceStride.y + startX * numComponents;
            chunk.set(arr.subarray(rowOffset, rowOffset + rowElements), chunkOffset);
            chunkOffset += rowElements;
          }
        }
        chunks.push({ data: chunk, dims: { x: rowLength, y: chunkHeight, z: chunkDepth } });
      }
    }
  }

  return chunks;
}

function splitForWorkers(big: Float16Array | Float32Array): Float16Array[] | Float32Array[] {
	const MAX_BYTES = 2**31-1;
	const n = big.length;
	const pieces = Math.max(1, Math.ceil(big.byteLength / MAX_BYTES));
	const size = Math.ceil(n / pieces);

	// Copy out every piece after the first before touching the original buffer.
  const rest: (Float16Array | Float32Array)[] = [];
	for (let i = 1; i < pieces; i++) {
		rest.push(big.slice(i * size, Math.min((i + 1) * size, n)));
	}

	// First piece takes ownership of the original buffer, truncated to its length.
	// This detaches `big`, so the large allocation is released instead of kept alive.
	const firstBytes = Math.min(size, n) * big.BYTES_PER_ELEMENT;
	const first = new Float16Array((big.buffer as ArrayBuffer).transfer(firstBytes));

  return [first, ...rest] as Float16Array[] | Float32Array[];
}