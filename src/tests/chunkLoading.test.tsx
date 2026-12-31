import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import PlayButton from '@/components/layout/MainPanel/PlayButton'
import { Loading } from '@/components/widgets/Loading'
import { useDataFetcher } from '@/hooks/useDataFetcher'
import { useGlobalStore } from '@/stores/GlobalStore'
import { useZarrStore } from '@/stores/ZarrStore'
import { useErrorStore } from '@/stores/ErrorStore'

const { fetchChunk, cache } = vi.hoisted(() => ({ fetchChunk: vi.fn(), cache: new Map() }))
vi.mock('@/stores/CacheStore', () => ({ useCacheStore: { getState: () => ({ cache, maxSize: 0, setMaxSize: vi.fn() }) } }))
vi.mock('@/data/zarr/dataFetchers', () => ({
  zarrFetcher: () => ({
    getMetadata: async () => ({ shape: [6, 2, 2], chunkShape: [2, 2, 2] }),
    fetchChunk,
  }),
}))
vi.mock('@/workers/pool', () => ({ getPool: () => ({
  dispatch: async (job: string, { raw, array }: { raw: { data: Float16Array }, array: Float16Array }) =>
    job === 'textureData' ? { textureData: new Uint8Array(array) } : ({
    chunkF16: raw.data, thisShape: [2, 2, 2], chunkStride: [4, 2, 1], range: { min: 0, max: 5 },
  }),
}) }))
vi.mock('@/lib/helpers', () => ({
  GetCurrentArray: () => {
    const [start, end] = useZarrStore.getState().currentChunks.z
    const values = new Float16Array((end - start) * 8)
    for (let z = start; z < end; z++) values.set(cache.get(`local_chunk_z${z}_y0_x0`).data, (z - start) * 8)
    return values
  },
  calculateStrides: () => [4, 2, 1], getCacheBase: () => 'local', parseLoc: String,
  GetDimInfo: async () => ({ dimArrays: [[0, 1, 2, 3, 4, 5], [0, 1], [0, 1]], dimUnits: [], dimNames: [] }),
}))
vi.mock('@/data/zarr/ZarrLoaderLRU', () => ({ GetAttributes: async () => ({}) }))
vi.mock('@/data/zarr/GTGetters', () => ({}))
vi.mock('@/data/geo/parseExtent', () => ({ parseExtent: vi.fn() }))
vi.mock('@/gpu/textures/ProjectionTexture', () => ({ handleIrregularGrid: vi.fn() }))
vi.mock('@/gpu/tsl/utils/uniforms', () => ({ setMapTextures: vi.fn(), coarseVolume: {}, coarsePlaceholder: null }))
vi.mock('@/components/layout/css/MainPanel.css', () => ({}))
vi.mock('@/hooks', () => ({ useAxisIndices: () => ({ zIdx: 0 }) }))
vi.mock('@/components/layout/MainPanel/PanelButton', () => ({
  PanelButton: ({ onClick }: { onClick: () => void }) => <button onClick={onClick}>Controls</button>,
}))
vi.mock('@/components/ui', () => ({ Button: 'button', Card: 'div', CardContent: 'div', Slider: () => null }))
vi.mock('@/components/ui/field', () => ({ Field: 'div', FieldLabel: 'label' }))
vi.mock('@/components/ui/progress', () => ({ Progress: 'progress' }))

function Viewer() {
  const variable = useGlobalStore(s => s.variable)
  return <><PlotProbe key={variable} /><Loading /><PlayButton /></>
}

function PlotProbe() {
  const { show } = useDataFetcher()
  return show ? <canvas /> : null
}

it('keeps the plot through overlapping chunk clicks, failure and retry', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const host = document.createElement('div')
  const root = createRoot(host)
  const button = (label: string) => [...host.querySelectorAll('button')].find(b => b.textContent === label)!
  const chunk = { data: new Float16Array(8).fill(2) }
  const initial = Promise.withResolvers<typeof chunk>()
  const next = Promise.withResolvers<typeof chunk>()
  fetchChunk.mockReturnValueOnce(initial.promise).mockReturnValueOnce(next.promise).mockResolvedValue({ data: new Float16Array(8).fill(4) })
  useGlobalStore.setState({ variable: 'local', zMeta: [{ name: 'local', chunks: [2, 2, 2], chunkSize: 16 }] })
  useZarrStore.setState({ ndSlices: [[2, 4], [0, 2], [0, 2]] })
  try {
    await act(async () => root.render(<Viewer />))
    expect(host.querySelector('canvas')).toBeNull()
    expect(host.textContent).toContain('Downloading...')
    await act(async () => {
      initial.resolve(chunk)
      await vi.waitFor(() => expect(useGlobalStore.getState().plotOn).toBe(true))
    })
    const plot = host.querySelector('canvas')
    expect(plot).toBeTruthy()
    const old = useGlobalStore.getState().mainTextures![0]
    const dispose = vi.spyOn(old, 'dispose')
    await act(async () => button('Controls').click())
    await act(async () => button('Grab Next Chunk').click())
    expect(host.querySelector('canvas')).toBe(plot)
    expect(dispose).not.toHaveBeenCalled()
    expect(host.textContent).not.toContain('Downloading...')
    expect(button('Grab Next Chunk').querySelector('[aria-label="Loading chunk"]')).toBeTruthy()
    expect(button('Grab Prev Chunk').disabled).toBe(true)
    await act(async () => button('Grab Prev Chunk').click())
    expect(fetchChunk).toHaveBeenCalledTimes(2)
    expect(fetchChunk.mock.calls[1][1][0]).toEqual([4, 6])
    await act(async () => next.reject(new Error('offline')))
    expect(useErrorStore.getState().customError).toContain('offline')
    expect(host.querySelector('canvas')).toBe(plot)
    expect(useZarrStore.getState().ndSlices[0]).toEqual([2, 4])
    expect(button('Grab Next Chunk').disabled).toBe(false)
    await act(async () => {
      button('Grab Next Chunk').click()
    })
    await act(async () => {
      await vi.waitFor(() => expect(useGlobalStore.getState().mainTextures?.[0]).not.toBe(old))
    })
    expect(fetchChunk.mock.calls[2][1][0]).toEqual([4, 6])
    expect(useZarrStore.getState().ndSlices[0]).toEqual([2, 6])
    const image = useGlobalStore.getState().mainTextures![0].image
    expect(Array.from(image.data as Uint8Array)).toEqual([...chunk.data, ...Array(8).fill(4)])
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(host.querySelector('canvas')).toBe(plot)
    // A failed request must not move the cached chunks the current plot still reads
    // Prev loads z0, reuses z1, then fails on z2
    const lastChunk = cache.get('local_chunk_z2_y0_x0')
    fetchChunk.mockReset()
    fetchChunk.mockResolvedValueOnce({ data: new Float16Array(8).fill(4) }).mockRejectedValueOnce(new Error('offline'))
    cache.delete('local_chunk_z2_y0_x0')
    await act(async () => button('Grab Prev Chunk').click())
    await act(async () => {
        await vi.waitFor(() => expect(button('Grab Prev Chunk').disabled).toBe(false))
    })
    expect(cache.get('local_chunk_z1_y0_x0').sliceStart).toEqual([2, 0, 0])
    expect(useZarrStore.getState().ndSlices[0]).toEqual([2, 6])
    cache.set('local_chunk_z2_y0_x0', lastChunk)
    cache.delete('local_chunk_z0_y0_x0')
    fetchChunk.mockReset()
    fetchChunk.mockResolvedValue({ data: new Float16Array(8).fill(4) })
    await act(async () => button('Grab Prev Chunk').click())
    await act(async () => {
      await vi.waitFor(() => expect(useGlobalStore.getState().status).toBeNull())
    })
    expect(fetchChunk.mock.calls[0][1][0]).toEqual([0, 2])
    expect(useZarrStore.getState().ndSlices[0]).toEqual([0, 6])
    expect(host.querySelector('canvas')).toBe(plot)
    // A normal reload supersedes a chunk request and still clears the plot.
    const late = Promise.withResolvers<typeof chunk>()
    cache.clear()
    useZarrStore.setState({ ndSlices: [[2, 4], [0, 2], [0, 2]] })
    await act(async () => useZarrStore.getState().ReFetch())
    await act(async () => {
      await vi.waitFor(() => expect(useGlobalStore.getState().mainTextures).toBeDefined())
    })
    fetchChunk.mockReturnValueOnce(late.promise)
    await act(async () => button('Grab Next Chunk').click())
    expect(useZarrStore.getState().pendingChunk).toBeTruthy()
    const previous = useGlobalStore.getState().mainTextures![0]
    const release = vi.spyOn(previous, 'dispose')
    cache.clear()
    await act(async () => {
      useGlobalStore.setState({ initStore: 'local-B', variable: 'B' })
      useZarrStore.getState().ReFetch()
    })
    expect(release).toHaveBeenCalledTimes(1)
    expect(host.querySelector('canvas')).toBeNull()
    await act(async () => {
      await vi.waitFor(() => expect(useGlobalStore.getState().mainTextures).toBeDefined())
    })
    const replacement = useGlobalStore.getState().mainTextures
    await act(async () => late.resolve(chunk))
    expect(useGlobalStore.getState().mainTextures).toBe(replacement)
    expect(release).toHaveBeenCalledTimes(1)
    expect(useZarrStore.getState().ndSlices[0]).toEqual([2, 4])
  } finally {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
  }
})
