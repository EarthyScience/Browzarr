# Bug Sweep: cache and store switching (2026-12-15)

Read-only sweep of the cache, loaders and fetch pipeline. Findings come from reading the code; none were reproduced in a browser.
Where an item matches the earlier `BUG_SWEEP.md` finding, the old number is given. "Still open" means I re-checked it against the current code.

## Major

1. **Different local files can share one cache.** Still open (old 1.4).
   - Local NetCDF, GeoTIFF and Zarr use the file or folder name as the store id (`local:${name}`, `local_${baseDir}`). See `data/loaders/loadNetCDF.ts`, `data/loaders/loadGeoTiff.ts` and `components/layout/MainPanel/LocalZarr.tsx`.
   - Open `run1/output.nc`, then `run2/output.nc`, with the same variable and shape. The cache check in `data/zarr/GetArray.ts` only compares kernel, origin and shape, so it serves run1's chunks. The cached dims and metadata are reused too.
   - The user sees the wrong data with no error.
   - Fix: `clearCache()` when a local store opens, or append `size_lastModified` to the id. Icechunk has the same problem across branch, tag and snapshot (old 1.3).

2. **A failed open leaves the app half-switched.** Still open (old 1.5).
   - `RemoteDataset.tsx` sets `useNC:false`, `useGT:false` and the new `initStore` before the open succeeds. `StoreInitializer.tsx` sets `currentStore` before `setupZarr` succeeds.
   - If the open fails, the old plot stays on screen. Any later `ReFetch` (slice change, play button) reads the old variable with the new store's flags and cache keys. It either throws or shows nothing.
   - Fix: stage the new store, and commit `initStore`, the flags and `currentStore` only on success.

3. **`variable` and the plot aren't cleared when the store changes.** Still open (old 1.6).
   - After a successful switch, `variable`, `plotOn`, `mainTextures`, `ndSlices` and `axisMapping` still describe the old store. The next `ReFetch` (play button, analysis re-fetch) asks the new store for a variable that may not exist.
   - Only `variable2` is reset, in `MetaData.tsx`.
   - Fix: one `resetForNewStore()` that every loader calls on success.

4. **Slow loads can overwrite newer ones.** Still open (old 1.1, 1.2, 1.10).
   - `hooks/useDataFetcher.tsx` has no stale-request guard. `abortController` and `fetchKey` exist in `ZarrStore` but nothing uses them.
   - Switching variables quickly lets a slow load A finish after B and overwrite B's shape, `valueScales`, units and texture. `GetArray` also sets `currentChunks`, `strides` and `arraySize` globally at the start, so whichever call runs last wins.
   - The load token in `setupZarr` doesn't cover `loadNetCDF` or `loadGeoTiff`. A slow remote Zarr can land after a newly opened local file and overwrite its `variables` and `zMeta`.
   - Fix: one generation counter, checked after each `await` in `useDataFetcher` and in all loaders.

## Medium

5. **Cache keys don't say which dimensions are plotted.** Partly fixed from the old list.
   - `GetArray` and `getCacheBase` (`lib/helpers.ts`) use `scalarIndices`, which keeps the scalar values but drops which dimension each belongs to and the x/y/z mapping.
   - On a 4D variable, t=5 with (lev, lat, lon) plotted and lev=5 with (t, lat, lon) plotted both give the key `..._5`. Swapping x and y with square chunks collides the same way. The origin and shape check catches it only when the shapes differ.
   - Fix: put `dim:index` pairs and the mapping into one shared key function.

6. **`GetArray` and `getCacheBase` already disagree.** Dormant today.
   - `GetArray` appends `_time${idx4D}` for rank >= 4. `getCacheBase` doesn't. Nothing calls `setIdx4D`, so it hasn't bitten yet.
   - If `idx4D` is ever set, every cache read returns an all-zero array.
   - Deleting `idx4D`, or sharing the key function from 5, fixes it.

7. **Bivariate reads can use the wrong variable's chunk layout.** Related to old 2.2.
   - `GetArray(variable2)` and `GetArray()` run concurrently. Both call `setCurrentChunks`, `setStrides` and `setArraySize`, and the last to finish wins.
   - If the two variables are chunked differently, reads for the primary variable iterate the wrong chunk ids.

8. **NetCDF WASM module handling.** Still open (old 1.7, 1.8).
   - The module is never closed when you switch to Zarr or GeoTIFF.
   - `loadNetCDF` closes the old module while its fetches may still be running.
   - Two overlapping NetCDF loads can close each other's module.

9. **Coordinate-variable metadata collisions.**
   - The coordinate-metadata cache key `${initStore}_${dim}_meta` is the same as the variable-metadata key for a variable with that name. The dim version has no `shape`.
   - Plotting a coordinate variable such as `lat` can read the dim version. `GetZarrDims` then iterates `meta.shape` and throws if `dimNames` is missing.

## Lower than the old sweep rated

- **Chunk eviction mid-load (old 4.3, was HIGH).** Mostly guarded by the "Selection won't fit in Cache" check, which disables Plot. It is still unguarded on the URL-driven path. There, an evicted chunk makes the rescale pass in `GetArray` throw on `const {data, compressed} = chunk`, or leaves zeros.
- **Local Zarr failures are swallowed.** `LoadLocalZarr` only logs the error, and `handleFileSelect` still opens the variables panel with the old store's variables.

## Fixed since the old sweep
- The old "cache key drops non-plotted dim indices" item (old 0.1).
- The `.catch` on `useDataFetcher`.
- `normalize` dividing by zero.
- Scaling lost after analysis.
- GeoTIFF nodata not masked.

## Suggested order
1. Items 2 and 3 together: a staged commit plus a `resetForNewStore()`.
2. Item 4: a generation counter.
3. Item 1: clear the cache on local opens (fewest lines, but it also drops cached remote data).
4. Items 5 and 6: one shared cache-key function.
