import { getBaseImage } from '@/data/geo/baseImage';
import { CompressArray, DecompressArray, RescaleArray } from '@/data/zarr/utils';
import { arrayRange } from '@/lib/arrayMath';
import { FetchStoreOptions } from '@/types/Interfaces';
import { decompressSync } from 'fflate';
import { toHalfFloat } from 'three/src/extras/DataUtils.js';
import { BiTextureIn, createTextureData, createBiVarTextureData, textureIn, textureOut } from './tasks/createTextureData';
import { processChunk, processIn, processOut } from './tasks/processChunk';
import { TypedArray } from '@/lib/helpers';
import { coarseIn, coarsenOut, coarsenVolume, } from './tasks/createCoarseTexture';
interface normalizeIn{
    data: Uint8Array | Float16Array;
    minVal: number;
    range: number;
    useF16: boolean;
}
interface readRasterIn {
    gtSource: File | string;
    fetchOptions?: FetchStoreOptions | null;
    imageNum: number;
    winX: [number, number];
    winY: [number, number];
    sample:number
}

interface readRasterOut{
    data: TypedArray;
    width: number;
    height: number;
    valueScale:{minVal:number, maxVal:number}
}


function normalizeTextureData({data, minVal, range, useF16}: normalizeIn){
    const textureData = useF16 ? new Uint16Array(data.length) : new Uint8Array(data.length)
    for (let i = 0; i < data.length; i++){
        const normed = (data[i] - minVal) / range;
        if (isNaN(normed)){
        textureData[i] = useF16 
            ?	toHalfFloat(NaN)
            :	255;
        } else {
        textureData[i] = useF16
            ?	toHalfFloat(normed)
            :	normed * 254;
        }
    };
    return {textureData}
}

async function readRasterData({gtSource, fetchOptions, imageNum, winX, winY, sample}: readRasterIn){
    const geotiff = await getBaseImage(gtSource, fetchOptions)
    const image = await geotiff.getImage(imageNum)
    const data = await image.readRasters({
        window: [winX[0], winY[0], winX[1], winY[1]],
        samples: [sample]
    })
    const {width,height} = data
    const noData = image.getGDALNoData()
    const raster = noData !== null && Number.isFinite(noData)
        ? Float32Array.from(data[0] as Uint8Array, v => v === noData || v === Math.fround(noData) ? NaN : v)
        : data[0]
    const valueScale = arrayRange(raster as Uint8Array)
    return {data:raster, width, height, valueScale}
}

function decompressArray({array}:{array:Uint8Array}){
    const decompressed = decompressSync(array)
	const newArray = new Float16Array(decompressed.buffer)
	return {newArray}
}
interface RescalerIn{array:Float16Array | Uint8Array; 
    delta:number; 
    compressed: boolean
}

function rescaler({array, delta, compressed}:RescalerIn){
    if (compressed){
        const decompressed = DecompressArray(array as Uint8Array)
        RescaleArray(decompressed, delta);
        return { array: CompressArray(decompressed, 7) }
    } else {
        RescaleArray(array as Float16Array, delta);
        return {array}
    }
}
    
export const tasks = {
    normalizeData: (d: normalizeIn): {textureData: Uint8Array | Uint16Array} => normalizeTextureData(d),
    readRasterData: (d: readRasterIn): Promise<readRasterOut> => readRasterData(d),
    decompress: (d: {array:Uint8Array}): {newArray: Float16Array} => decompressArray(d),
    processChunk: (d: processIn) : Promise<processOut> => processChunk(d),
    textureData: (d: textureIn) : textureOut => createTextureData(d),
    biTextureData: (d: BiTextureIn) : textureOut => createBiVarTextureData(d),
    rescaler: (d: RescalerIn) : {array: Float16Array | Uint8Array} => rescaler(d),
    coarseVolume: (d: coarseIn) : Promise<coarsenOut> => coarsenVolume(d)
};
