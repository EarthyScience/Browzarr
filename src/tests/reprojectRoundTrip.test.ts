import { beforeEach, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { useGlobalStore } from '@/stores/GlobalStore'
import { usePlotStore } from '@/stores/PlotStore'
import { useZarrStore } from '@/stores/ZarrStore'
import { reproject, resetProjection, syncProjection } from '@/gpu/textures/ProjectionTexture'

const t = [0, 1, 2]
const lat = Array.from({ length: 16 }, (_, i) => -75 + i * 10)
const lon = Array.from({ length: 32 }, (_, i) => -155 + i * 10)
const irregularLat = lat.map(v => v + (v * v) / 1000)

let wasUnique = false
const switchTo = (plotType: string) => {
    usePlotStore.setState({ plotType })
    wasUnique = syncProjection(wasUnique, true)
}

const load = (yArray: number[]) => {
    const dimArrays = [t, yArray, lon]
    const dimNames = ['t', 'lat', 'lon']
    const dimUnits = ['days', 'deg', 'deg']
    useGlobalStore.setState({
        dimArrays, dimNames, dimUnits,
        axisDimArrays: dimArrays, axisDimNames: dimNames, axisDimUnits: dimUnits,
        shape: new THREE.Vector3(2, 1, 2),
        flipY: false, borderCompatible: true,
        remapTexture: undefined, remapBorders: undefined, isReprojected: false,
    })
    useZarrStore.setState({ axisMapping: { x: 2, y: 1, z: 0 }, xSlice: [0, null], ySlice: [0, null] })
    usePlotStore.setState({
        plotType: 'flat', is360Deg: false, nativeCRS: 'EPSG:4326', destCRS: '+proj=moll',
        xSlice: [0, null], ySlice: [0, null], zSlice: [0, null],
    })
    wasUnique = false
}

const expectNative = (yArray: number[]) => {
    const s = useGlobalStore.getState()
    expect(s.axisDimNames).toEqual(['t', 'lat', 'lon'])
    expect(s.axisDimUnits).toEqual(['days', 'deg', 'deg'])
    expect(s.axisDimArrays).toEqual([t, yArray, lon])
    expect(s.shape.y).toBeCloseTo(1)
}

const expectProjected = () => {
    const s = useGlobalStore.getState()
    expect(s.remapTexture).toBeDefined()
    expect(s.axisDimNames).toEqual(['t', 'Y', 'X'])
    expect(s.axisDimArrays[2]).toHaveLength(s.remapTexture!.image.width)
    expect(s.axisDimArrays[1]).toHaveLength(s.remapTexture!.image.height)
}

describe('reprojection across plot types', () => {
    beforeEach(() => load(lat))

    it.each(['flat', 'volume', 'point-cloud'])('restores native axes on the sphere and reprojects on %s', (plotType) => {
        reproject()
        expectProjected()
        const shapeY = useGlobalStore.getState().shape.y
        switchTo('sphere')
        expect(useGlobalStore.getState().remapTexture).toBeUndefined()
        expectNative(lat)
        switchTo(plotType)
        expectProjected()
        expect(useGlobalStore.getState().shape.y).toBeCloseTo(shapeY)
    })

    it('stays native after a reset on the sphere', () => {
        reproject()
        switchTo('sphere')
        resetProjection()
        switchTo('flat')
        expect(useGlobalStore.getState().remapTexture).toBeUndefined()
        expectNative(lat)
    })

    it('stays consistent when the target CRS became invalid on the sphere', () => {
        reproject()
        switchTo('sphere')
        usePlotStore.setState({ destCRS: 'nonsense' })
        switchTo('flat')
        expect(useGlobalStore.getState().remapTexture).toBeUndefined()
        expect(useGlobalStore.getState().isReprojected).toBe(false)
        expectNative(lat)
    })

    it('does not reproject an irregular grid that was never reprojected', () => {
        load(irregularLat)
        switchTo('sphere')
        expect(useGlobalStore.getState().remapTexture).toBeDefined()
        switchTo('flat')
        expect(useGlobalStore.getState().remapTexture).toBeUndefined()
        expect(useGlobalStore.getState().remapBorders).toBeDefined()
        expectNative(irregularLat)
    })
})
