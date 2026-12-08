import { describe, expect, test } from 'vitest'
import * as THREE from 'three'
import { GetCurrentArray, GetTimeSeries, getCRSTimeSeries, calculateStrides } from '@/lib/helpers'
import { CompressArray } from '@/data/zarr/utils'
import { useCacheStore } from '@/stores/CacheStore'
import { useGlobalStore } from '@/stores/GlobalStore'
import { useZarrStore } from '@/stores/ZarrStore'

// Mirrors GetArray without coarsening: raw [7,5,6] cut into [3,2,4] chunks, sliced from raw index 1 on every dim
const rawShape = [7, 5, 6]
const chunkDims = [3, 2, 4]
const sliceStart = [1, 1, 1]
const dataShape = rawShape.map((extent, dim) => extent - sliceStart[dim])
const strides = calculateStrides(dataShape)
const chunkRanges = rawShape.map((extent, dim) => [Math.floor(sliceStart[dim] / chunkDims[dim]), Math.ceil(extent / chunkDims[dim])])
const missingChunk = 'z0_y1_x0'

function populateStores(){
	const { cache } = useCacheStore.getState()
	cache.clear()
	useGlobalStore.setState({ initStore: 'test', variable: 'var', idx4D: null, dataShape, strides } as any)
	useZarrStore.setState({ ndSlices: [], arraySize: dataShape.reduce((a, b) => a * b, 1), currentChunks: { z: chunkRanges[0], y: chunkRanges[1], x: chunkRanges[2] } } as any)
	for (let z = chunkRanges[0][0]; z < chunkRanges[0][1]; z++) {
		for (let y = chunkRanges[1][0]; y < chunkRanges[1][1]; y++) {
			for (let x = chunkRanges[2][0]; x < chunkRanges[2][1]; x++) {
				const chunkID = `z${z}_y${y}_x${x}`
				if (chunkID === missingChunk) continue
				const origin = [z, y, x].map((c, dim) => Math.max(c * chunkDims[dim], sliceStart[dim]))
				const shape = [z, y, x].map((c, dim) => Math.min((c + 1) * chunkDims[dim], rawShape[dim]) - origin[dim])
				const stride = calculateStrides(shape)
				const data = new Float16Array(shape.reduce((a, b) => a * b, 1))
				for (let i = 0; i < data.length; i++) {
					const local = [Math.floor(i / stride[0]), Math.floor(i / stride[1]) % shape[1], i % shape[2]]
					const dest = local.map((v, dim) => v + origin[dim] - sliceStart[dim])
					data[i] = dest[0] * 100 + dest[1] * 10 + dest[2] + 1
				}
				const compressed = (z + y + x) % 2 === 0
				cache.set(`test_var_chunk_${chunkID}`, {
					data: compressed ? CompressArray(data, 1) : data,
					shape, stride, compressed, origin, sliceStart,
				})
			}
		}
	}
}

const normals = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(n => new THREE.Vector3(...n))
const uvValues = [0.01, 0.13, 0.5, 0.77, 0.99]

describe('chunked timeseries matches full-array timeseries', () => {
	test('GetTimeSeries', () => {
		populateStores()
		const fullArray = GetCurrentArray()
		for (const normal of normals) {
			for (const u of uvValues) {
				for (const v of uvValues) {
					const info = { uv: new THREE.Vector2(u, v), normal }
					const reference = GetTimeSeries({ data: fullArray, shape: dataShape, stride: strides }, info)
					expect(GetTimeSeries({ shape: dataShape, stride: strides }, info)).toEqual(reference)
				}
			}
		}
	})

	test('getCRSTimeSeries', () => {
		populateStores()
		const fullArray = GetCurrentArray()
		const strip: [number, number][] = [[0, 0], [-1, -1], [0.3, 0.6], [0.99, 0.2], [0.5, 0.99]]
		for (const normal of normals.slice(0, 4)) {
			for (const u of uvValues) {
				const info = { uv: new THREE.Vector2(u, u), normal }
				const reference = getCRSTimeSeries(fullArray, info, dataShape, strip)
				expect(getCRSTimeSeries(undefined, info, dataShape, strip)).toEqual(reference)
			}
		}
	})
})
