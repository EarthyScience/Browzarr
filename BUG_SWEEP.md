# Pre-1.0 Bug Sweep (2026-12-14)

Read-only sweep by six parallel reviewers (store switching, 2D↔3D, reprojection, data pipeline, GPU/analysis/export, UI/tooling).
Findings are from reading the code; none were reproduced in a browser. Items marked ✅ were spot-checked by hand and confirmed.
Duplicates found by multiple reviewers are merged.

**Tooling:** `tsc --noEmit` clean · `vitest` 26/26 pass · `eslint` ~30 errors (mostly React-compiler `set-state-in-effect`, see §7).

---

## 0. Fix-first shortlist (cheap + high impact)

| # | Fix | Where |
|---|-----|-------|
| 1 | ✅ `ArrayMinMax`: `else if` → two `if`s (max wrong whenever first elem is max, e.g. descending lat) | `src/lib/arrayMath.ts:11-12` |
| 2 | ✅ CUMSUM rescale: `Math.abs(minVal), Math.abs(minVal)` → second should be `maxVal` | `src/gpu/webGPU.ts:235` |
| 3 | ✅ `useCoordBounds` early return before hooks → "Rendered fewer hooks" crash on store switch | `src/hooks/useCoordBounds.tsx:11-13` |
| 4 | ✅ `k in variables` on a `string[]` is always false → CRS var fallback dead | `src/data/geo/parseExtent.ts:50,56` |
| 5 | ✅ Cache key drops non-plotted dim indices → changing level/band shows old data | `src/data/zarr/GetArray.ts:59-60`, `helpers.ts getCacheBase` |
| 6 | `.catch` on `Promise.all` in `useDataFetcher` → failed loads stick on "Downloading..." | `src/hooks/useDataFetcher.tsx:120-142` |
| 7 | `normalizeArray` `if (!min \|\| !max)` treats `min=0` as missing | `src/gpu/textures/ProjectionTexture.ts:59` |
| 8 | `ResizeBar` computes `boundedHeight` then calls `setHeight(newHeight)` | `src/components/layout/LinePlotArea/ResizeBar.tsx:26-29` |
| 9 | Analysis range 0 → all NaN (`range \|\| 1`) | `src/gpu/Analysis.ts:67-73` |
| 10 | Analysis Execute enabled when `variable2` is `undefined` (checks `=== 'Default'`) | `AnalysisOptions.tsx:327` |

---

## 1. Store / dataset / variable switching

- **HIGH: no stale-request guard in `useDataFetcher`.** A slow fetch for variable A can land after B and set shape/valueScales/units, so the texture is built from a mix of A's and B's state. `ZarrStore.abortController`/`fetchKey` exist but are unused. The same code also lacks a `.catch` (see §0 #6). *Fix:* generation token checked after each await, plus an abort signal into the fetchers. `useDataFetcher.tsx:62-165`
- **HIGH: only `setupZarr` bumps `loadToken`.** If a slow remote Zarr resolves after a local NetCDF or GeoTIFF has been opened, it overwrites `variables`/`zMeta`. *Fix:* a shared `beginLoad()` token checked in every loader (`loadNetCDF`, `loadGeoTiff`, `LoadLocalZarr`). `StoreInitializer.tsx:151-175`
- **HIGH: Icechunk branch/tag/snapshot are missing from every cache key.** Opening another snapshot of the same URL serves cached data from the first ref. `StoreInitializer.tsx:212-228`, `ZarrLoaderLRU.ts`, `icechunk-store.ts:248`
- **MED-HIGH: local cache keys are only the file or folder name.** Two different `output.nc` files share a cache. *Fix:* add size, lastModified or a per-load id. `loadNetCDF.ts:45`, `loadGeoTiff.ts:40`, `LocalZarr.tsx:45`
- **MED: a failed remote load breaks the store that was open.** `useNC`/`useGT`/`initStore`/`currentStore` are committed before the open succeeds. *Fix:* stage the new store and commit only on success. `RemoteDataset.tsx:28-40`, `StoreInitializer.tsx:225-231`
- **MED: `variable`, `plotOn`, `mainTextures` and analysis state are not cleared on store change.** The old plot stays on screen while the getters point at the new store, so time series, analysis and export return zeros or garbage.
- **MED: the NetCDF WASM module is never closed when switching to Zarr or GeoTIFF**, which leaks memory. `StoreInitializer.tsx:224-231`, `LocalZarr.tsx:47`
- **MED: `loadNetCDF` closes the old module while fetches may still be using it**, and two racing NetCDF loads can close each other's module. `loadNetCDF.ts:41`, `dataFetchers.ts:87-110`
- **LOW-MED: GeoTIFF bivariate reads the primary variable's `_meta`** (`variable` instead of `thisVar`). `GTGetters.ts:95`
- **LOW-MED: an old store's retry loop (10×500 ms) can raise `zarrFetch` and clear the new store's status.** *Fix:* abort or supersede via the load token. `zarrita-store.ts`, `icechunk-store.ts`, `dataFetchers.ts fetchWithRetry`

## 2. 2D ↔ 3D / plot-type transitions
*(This was a partial pass. AxisCropper, AxisBars, `gpu/tsl` and the other plot components were not reviewed. Worth a second look.)*

- **MED: leaving analysis mode forces `plotType = 'volume'` for 3D data**, which throws away a Flat (z-slice), Sphere or Point-cloud choice. Entering analysis mode (`Analysis.ts:84`) also overwrites it. *Fix:* save the type on entry and restore it on exit. `Plot.tsx:170-180`
- **MED: bivariate hover uses the primary variable's `zChunk`/`zStart` for `variable2`.** The value is wrong if the two variables have different z chunking or one is cached whole. `FlatMap.tsx sampleArrays/handleMove`, `helpers.ts GetZChunk/GetCurrentSlice`
- **MED: remapped FlatMap hover uses `dataShape.slice(-2)` on the unsqueezed shape.** Any size-1 dimension gives the wrong y/x pair. `shapeRatio`'s `length == 2` check has the same problem. `FlatMap.tsx handleMove`
- **LOW-MED: hovering before a z-chunk has loaded reads past the end of an empty array**, so the info box shows NaN. *Fix:* bounds-check and show "no data". `helpers.ts GetCurrentSlice`

## 3. Reprojection / geo

- **HIGH: 0–360 data is shifted 180° after flat reprojection.** `remap360to180Monotonic` sorts `xArray` but the texture columns are not reordered. The point-cloud branch has the same issue. `ProjectionTexture.ts:237-239, 297-305, 394-399`
- **HIGH: country borders are projected from `nativeCRS` instead of EPSG:4326.** Borders collapse when the native CRS is projected (UTM etc.). `CountryBorders.tsx:35-37, 96-103`
- **HIGH: switching plot type re-runs `reproject()` against `xSlice/ySlice = [0,null]`**, which `reproject()` itself writes. That means full axes against a subset texture, so extents are wrong. *Fix:* read slices from ZarrStore, as `resetProjection` does. `ProjectionTexture.ts:388-391`, `Plot.tsx:193-196`
- **HIGH: switching to sphere after a reprojection keeps the projected axes and shape.** The sphere branch doesn't call the `resetProjection` logic before `handleIrregularGrid`. `ProjectionTexture.ts:229-233`
- **MED: CF `grid_mapping` is treated as a variable name, but it is an attribute whose value points at the CRS variable.** Standard CF stores therefore report "No CRS". `parseExtent.ts:48-57`
- **MED: non-finite `proj.forward` results (poles under Mercator, off-disk orthographic) reach min/max**, giving a NaN extent and the plot vanishes. *Fix:* skip non-finite values; consider clamping latitude to ±85.06 for 3857. `ProjectionTexture.ts:261-265`
- **MED: irregular-grid border UVs use `xArray[i]`/`yArray[j]` instead of `xSpace`/`ySpace`**, and `% 1` wraps lon=180 to 0. `ProjectionTexture.ts:121-126`
- **MED: GeoTIFF `epsgToProj` has no `.catch` and runs on every raster read.** It races the CRS reset and can overwrite a CRS the user set by hand. `GTGetters.ts:96-103`
- **MED: the destCRS input is uncontrolled (`defaultValue`)**, so it doesn't show the "Fetch EPSG" result. Separately, the invalid-texel fallback swaps i/j and width/height, which causes edge streaks under LinearFilter. `Reprojection.tsx:204-208, 287-290`, `ProjectionTexture.ts:339-340`

## 4. Data loading / chunks / workers

- **HIGH: fill-value masking on integer arrays turns NaN into 0**, because `.map` keeps the typed-array type. *Fix:* convert to Float32 first. `workers/tasks/processChunk.ts:38`
- **HIGH: the float32 fill check `v === fillValue` fails for non-representable fills** (-9999.9, 1e20). *Fix:* compare against `Math.fround(fillValue)`. `processChunk.ts:38`
- **HIGH: the 200 MB chunk LRU can evict chunks in the middle of a load** while the size guard allows up to about 4 GB. The rescale pass then throws on an undefined chunk, and `GetCurrentArray` silently skips missing chunks, leaving zeros. `CacheStore.ts:11`, `GetArray.ts:162-165`, `helpers.ts:273-274`
- **HIGH: the worker pool has no `onerror` and no try/catch around `postMessage`.** A crashed worker hangs its job forever and the pool shrinks permanently. `workers/pool.ts:30-41`
- **MED: an unhandled rejection when a mid-loop `fetchChunk` throws** while earlier jobs are still pending. `GetArray.ts:127-149`
- **MED: the cache key ignores the axis mapping and where each scalar index sits**, so swapping x/y with square chunks can reuse the wrong entry. `GetArray.ts:59-63`
- **MED: CF `scale_factor`/`add_offset` are ignored.** NetCDF `preScaling` is computed but never used, and Zarr never reads them. *Verify first* whether netcdf4-wasm already unpacks values. `dataFetchers.ts:47-67, 87-102`
- **MED: GeoTIFF nodata (`getGDALNoData`) is never masked**, which squashes the colormap. `workers/tasks.ts:51-61`, `GTGetters.ts`
- **MED: GeoTIFF window with a `null` slice end is never resolved to the image width/height.** `winX`/`winY` are hardcoded to dims 1/0, ignoring `axisMapping`. `GTGetters.ts:80-86`
- **MED: the rescale pass transfers the cached chunk's buffer.** If the worker fails, the cache keeps a detached buffer. `GetArray.ts:164-165`
- **MED: an all-NaN selection gives `min=Infinity, max=-Infinity`**, so the plot is blank with no message. `GetArray.ts:168-172`

## 5. GPU analysis / keyframes / export / shaders

- **HIGH: CUMSUM rescale typo** (§0 #2).
- **HIGH: `setScalingFactors([newScalingFactor])` throws away the load-time scaling factor**, so values after analysis are off by 10^k. `Analysis.ts:48`
- **HIGH: a transfer-function expression that passes validation can throw at call time** (e.g. `select(...)`, a builtin missing from `shaderBuiltins`) and crash the colorbar. *Fix:* test-call it inside `compileShaderExpression`. `lib/shaderToJs.ts:53-61`, `UnivariateColorbar.tsx:100`
- **HIGH: `useTwo` stays on after a reduction**, so the next op pairs a 2D result with the full 3D var2. `AnalysisOptions.tsx:121-130`, `Analysis.ts:22-40`
- **MED: the `CustomShader` path never destroys its buffers.** Its 2D dispatch order is (Y,X), and it has no try/catch. `webGPU.ts:362-481`
- **MED: a missing shader or a compile error leaves "Computing..." stuck.** `webGPU.ts:92` builds `Error(...)` without a `throw`. *Fix:* try/finally in `Analysis()`. `webGPU.ts:114-135`
- **MED: constant analysis output renders as all-NaN** (§0 #9).
- **MED: `valueScalesOrig` is never reset**, so resetting after switching variables restores the previous variable's range. `Analysis.ts:57,60`, `AnalysisOptions.tsx:160`
- **MED: the axis dropdown after a reduction lists original-shape indices but is interpreted against `analysisShape`.** `AnalysisOptions.tsx:248-253, 331-341`
- **MED: analysis mode survives a `reFetch` of the same variable** (new slice), so Execute runs on the stale `analysisArray`. `AnalysisOptions.tsx:93-108`
- **MED: animation export only restores keys from the first keyframe.** *Fix:* use `plan.changedStates.visual`. `ExportCanvas.tsx:379-385`
- **MED: a `toBlob` null is skipped**, so ffmpeg's frame sequence stops at the gap and the video is truncated silently. `ExportCanvas.tsx:421-428`

## 6. UI / state wiring

- **HIGH: URL query params write any matching store key with no allow-list**, including setters, textures and `transferFunc`. `?colormap=1` breaks the app. `StoreInitializer.tsx:136-149`
- **HIGH: colorbar divides by zero when min == max, and accepts `parseFloat('')` = NaN.** `normalize` in `helpers.ts:400` (used by Masker) has the same problem. `UnivariateColorbar.tsx:91-97`
- **MED: `transferFunc` is not reset on variable/store change** (Colorbar reset effect, ColorAdjuster Reset). `Colorbar.tsx:46-53`, `ColorAdjuster.tsx:69`
- **MED: `bivariateSelection` is not reset when bivariate is turned off**, so the colorbar shows var2's name and units. `Colorbar.tsx:26-28`
- **MED: `ResizeBar` clamp is ignored** (§0 #8).
- **MED: `getCookie` calls `JSON.parse` without a try/catch**, so a malformed cookie crashes WelcomeSplash. `lib/cookies.ts:12`
- **MED: Masker's select reads `getState().maskValue`** (no subscription), and `thisFillVal` is never re-synced. `Masker.tsx:16, 66`
- **MED: `handlePlot` can pass `undefined` slices or axis entries**, and `activeDims`/`deactiveDims` aren't re-synced on `meta` change. `MetaData.tsx:318-347`
- **LOW-MED: colorbar drag listeners leak if it unmounts mid-drag.** `UnivariateColorbar.tsx:76-89`
- **LOW-MED: the duplicate-dimension warning effect is missing the `dimNames` dependency.** `MetaData.tsx:327-332`
- **LOW: `ResizeBar` reads `window.innerHeight` in its `useState` initializer** (only matters if it is ever server-rendered). `ResizeBar.tsx:11`

## 7. Lint errors worth a look
- `ExportCanvas.tsx:295, 326`: locals mutated after render.
- `Reprojection.tsx:111,136,173`, `FlatMap.tsx:131,133`: refs read during render (possible stale UI).
- `MetaData.tsx:297`: `setIsBivariate` used above its `useState` declaration.
- Rest: `set-state-in-effect`, `no-unescaped-entities`, `prefer-const`. Noise, but errors fail `pnpm lint`.
