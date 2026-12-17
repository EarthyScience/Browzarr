# Crash Course

> User Interface.

<video src="/docs/media/main_light.webm" className="ui-image,light-only" autoPlay="true" loop="true" muted="true" playsInline="true">



</video>



<video src="/docs/media/main.webm" className="ui-image,dark-only" autoPlay="true" loop="true" muted="true" playsInline="true">



</video>



## Main menu

<steps>

### <icon className="icon-lg" name="i-tabler-database-plus"></icon> Select dataset

Use the `database` icon to load curated datasets, a remote Zarr or Icechunk store, or your own local files! See [Dataset loading](/menus/dataset-loading).

### <icon className="icon-lg" name="i-tabler-variable"></icon> Select variable

now, use the `variable` icon to select the variable you would like to see and click plot!

### Change plot type

<icon className="icon-lg" name="i-ph-cube-light">



</icon>

 Cube: usually for spatio-temporal variables, `x-y-t`.

<icon className="icon-lg" name="i-gg-menu-grid-o">



</icon>

 Point clouds

<icon className="icon-lg" name="i-ph-sphere-thin">



</icon>

 Sphere projection

<icon className="icon-lg" name="i-mdi-square-outline">



</icon>

 Rectangular projection

There some default plotting options depending on your dataset dimensions, however you could change to a different plot type if your data dimensions allow it.

### <icon className="icon-lg" name="i-noto-v1-artist-palette"></icon> Change Colormap

See [Colorbar](/menus/colorbar). Hover the colormap options to see how your plot will change, then click on the one you like to setup that one!

### <icon className="icon-lg" name="i-heroicons-adjustments-horizontal"></icon> Settings

Opens **Plot Settings** for the current plot type. See [Plot settings](/menus/plot-settings).

### <icon className="icon-lg" name="i-ph-play-pause-fill"></icon> Animation controls

Plays through the data along its animated dimension. Not shown for flat (2D) data.

### <icon className="icon-lg" name="i-ph-math-operations-bold"></icon> Apply operations

WebGPU-powered analytics (hidden while a bivariate plot is active) — see [Analytics](/menus/analytics).

</steps>

## Floating menu

<prose-steps>

### <icon className="icon-lg" name="i-ic-round-flip-camera-ios"></icon> Reset camera

Did you move around a lot? then click the reset camera icon.

### View

<icon className="icon-lg" name="i-cil-grid">



</icon>

 Orthographic

<icon className="icon-lg" name="i-icon-park-outline-perspective">



</icon>

 Perspective

### <icon className="icon-lg" name="i-codicon-graph-line"></icon> Plot lines: 1D transects

Click to view 1D transects (line plots) through the given dimension.

### <icon className="icon-lg" name="i-ion-image"></icon> Export images and animations

Do you want to use the output somewhere else? either has a static image or a video? we got you covered! See [Animation & export](/guides/animation-and-export).

### Export parameters

Export the current plot parameters as JSON or as a sharable URL that reopens Browzarr in the same state.

### <icon className="icon-lg" name="i-ic-outline-rocket-launch"></icon> Performance mode

Sets the render/performance mode: pick one of three levels (rocket, car, snail) — each step halves the render resolution for smoother interaction with very large datasets. Turn on **Only while moving** to render at full resolution when the camera is still and drop to the selected level only while you rotate or pan.

</prose-steps>

## Opening Browzarr from a URL

Browzarr reads query parameters on load, so a link can open a dataset directly:

- `initStore` (or `dataset`) — URL of a remote store, or a local path when served by the npm/Julia versions
- `variable`, `plotType`, and other plot/colormap settings — applied as initial state
- `reproject=true` — reproject the data on load; `export=true` — export an image on load

The easiest way to get such a link is the **Export parameters** button above; the welcome splash's **Quick Start** link is an example.

## Footer

The footer shows the MPI for Biogeochemistry logos and the copyright notice.
