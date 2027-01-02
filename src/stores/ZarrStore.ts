import { create } from "zustand";
import { FetchStoreOptions, IcechunkStoreOptions } from "@/types/Interfaces";


type ZarrState = {
  zSlice: [number  , number | null],
  ySlice: [number  , number | null],
  xSlice: [number  , number | null],
  compress: boolean,
  currentStore: any;
  reFetch: boolean;
  pendingChunk: { direction: 'next' | 'prev', slice: [number, number], zIdx: number } | null; // Set while extending the z range of the current plot
  currentChunks: {x:number[], y:number[], z:number[]};
  arraySize: number,
  useNC: boolean, // This one is more static and so toggling switch doesn't break all other logic
  ncModule: any,
  coarsen: boolean,
  kernelSize: number,
  kernelDepth: number,
  icechunkOptions: IcechunkStoreOptions | null;
  fetchOptions: FetchStoreOptions | null;
  abortController: AbortController | null;
  fetchKey: number;
  ndSlices: [number, number][];
  axisMapping: { x: number, y: number, z: number };
  useGT: boolean;
  gtSource: Blob | string | undefined; //Geotiff file reference

  setZSlice: (zSlice: [number , number | null]) => void;
  setYSlice: (ySlice: [number , number | null]) => void;
  setXSlice: (xSlice: [number , number | null]) => void;
  setNdSlices: (ndSlices: [number, number][]) => void;
  setAxisMapping: (mapping: { x: number, y: number, z: number }) => void;
  setCompress: (compress: boolean) => void;
  setCurrentStore: (currentStore: any) => void;
  setReFetch: (reFetch: boolean) => void;
  ReFetch: () => void;
  setCurrentChunks: (currentChunks: {x:number[], y:number[], z:number[]}) => void;
  setArraySize: (arraySize: number) => void;
  setUseNC: (useNC: boolean) => void;
  setCoarsen: (coarsen: boolean) => void;
  setKernelSize: (kernelSize: number) => void;
  setKernelDepth: (kernelDepth: number) => void;
  setIcechunkOptions: (options: IcechunkStoreOptions | null) => void;
  setFetchOptions: (options: FetchStoreOptions | null) => void;
  setAbortController: (controller: AbortController | null) => void;
  bumpFetchKey: () => void;
}

export const useZarrStore = create<ZarrState>((set, get) => ({
  zSlice: [0, null],
  ySlice: [0, null],
  xSlice: [0, null],
  ndSlices: [],
  axisMapping: { x: -1, y: -1, z: -1 },
  compress: false,
  currentStore: Promise.resolve(undefined),
  reFetch: false,
  pendingChunk: null,
  currentChunks: {x:[], y:[], z:[]},
  arraySize: 0,
  useNC: false,
  ncModule: null,
  coarsen: false,
  kernelSize: 2,
  kernelDepth: 2,
  icechunkOptions: null,
  fetchOptions: null,
  abortController: null,
  fetchKey: 0,
  useGT: false,
  gtSource: undefined,

  setZSlice: (zSlice) => set({ zSlice }),
  setYSlice: (ySlice) => set({ ySlice }),
  setXSlice: (xSlice) => set({ xSlice }),
  setNdSlices: (ndSlices) => set({ ndSlices }),
  setAxisMapping: (axisMapping) => set({ axisMapping }),
  setCompress: (compress) => set({ compress }),
  setCurrentStore: (currentStore) => set({ currentStore }),
  setReFetch: (reFetch) => set({ reFetch, pendingChunk: null }),
  ReFetch: () => set({ reFetch: !get().reFetch, pendingChunk: null }),
  setCurrentChunks: (currentChunks) => set({ currentChunks }),
  setArraySize: (arraySize) => set({ arraySize }),
  setUseNC: (useNC) => set({ useNC }),
  setCoarsen: (coarsen) => set({ coarsen }),
  setKernelSize: (kernelSize) => set({ kernelSize }),
  setKernelDepth: (kernelDepth) => set({ kernelDepth }),
  setIcechunkOptions: (options) => set({ icechunkOptions: options }),
  setFetchOptions: (options) => set({ fetchOptions: options }),
  setAbortController: (controller) => set({ abortController: controller }),
  bumpFetchKey: () => set(s => ({ fetchKey: s.fetchKey + 1 })),
}))