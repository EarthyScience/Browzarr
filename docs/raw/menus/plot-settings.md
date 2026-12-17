# Plot Settings

> Plot types, axes, camera and rendering options.

## Plot settings panel

Open the panel with the <icon name="i-heroicons-adjustments-horizontal" className="icon-lg">



</icon>

 **Plot Settings** icon in the main menu.

Plot settings are split into [Global settings](#global-settings) and settings specific to each plot type:

- [Volume](#volume)
- [Point cloud](#point-cloud)
- [Sphere](#sphere)
- [Flat map](#flat-map)

## Global settings

![The Global Settings section of the Plot Settings panel.](/media/global_settings_light.webp)![The Global Settings section of the Plot Settings panel.](/media/global_settings.webp)

### Value cropping

A min/max slider that hides values outside the chosen range.

<video src="/docs/media/value_cropping_light.webm" className="ui-image,light-only" autoPlay="true" loop="true" muted="true" playsInline="true">



</video>



<video src="/docs/media/value_cropping.webm" className="ui-image,dark-only" autoPlay="true" loop="true" muted="true" playsInline="true">



</video>



### NaN transparency, NaN color

*Not shown for point clouds.*

- **NaN transparency** (0–1) — how transparent missing values are
- **NaN color** — the color used for missing values

### Interpolate pixels

*Not shown for point clouds.*

Smooths between cells instead of showing hard pixels. On a volume this switches to Raymarch.

<div style="display:flex">
<div style="width:50%">

![Nearest](/media/nearest_pixels.webp)

*Nearest Neighbor*

</div>

<div style="width:50%">

![Interpolated](/media/inteprolated_pixels.webp)

*Interpolated*

</div>
</div>

### Masking

Mask either values or features:

- **Mask Value** — values equal to this are hidden. Click **Set Value** to apply (*not shown in bivariate mode*)
- **Mask Feature** — **None**, **Land** or **Water**

<div style="display:flex">
<div style="width:33%">

![No Mask](/media/no_mask.webp)

*No Mask*

</div>

<div style="width:33%">

![Mask Land](/media/water_mask.webp)

*Mask Land*

</div>

<div style="width:33%">

![Mask Water](/media/land_mask.webp)

*Mask Water*

</div>
</div>

### Reprojection

![Reprojection menu.](/media/reprojection_light.webp)

![Reprojection menu](/media/reprojection.webp)

On load, Browzarr will try to find a CRS in the metadata. If one doesn't exist or Browzarr is unable to parse one, you can enter it manually.

**All values must be proj strings**.

Clicking <icon name="tabler:world-search">



</icon>

 will fetch the `proj string` for a given EPSG code.

<div style="display:flex">
<div style="width:50%">

![Native CRS](/media/native_crs.webp)

*EPSG:4326 (Native)*

</div>

<div style="width:50%">

![Raymarch](/media/reprojected.webp)

*EPSG:3413 (Reprojected)*

</div>
</div>

### Show borders

Overlays country borders. Disabled when the spatial extent could not be parsed (and during some analyses).

- **Texture / Lines** — how borders are drawn (Texture follows displacement)
- **Border width**  — *Texture only*
- **Border color**

### Adjust extent

*Depreciated*

If your dataset comes without axis coordinates (and your dataset is in lat/lon) you can set the lat/lon explicitly here to align with borders.

---

## Volume

![The Volume section of the Plot Settings panel, fully expanded.](/media/volume_settings_light.webp)

![The Volume section of the Plot Settings panel, fully expanded.](/media/volume_settings.webp)

### Renderer

Switch between **DDA** and **Raymarch**.

- **DDA** explicitly marches through each voxel and performant at lower resolutions. Performance will degrade at very high resolutions. This is the default.
- **Raymarch** can interpolate between voxels and produces softer volumes. It is used automatically when [Interpolate pixels](#interpolate-pixels) is on. Performance is generally constant.
Use this for very high resolution volumes

<div style="display:flex">
<div style="width:50%">

![DDA](/media/dda.webp)

*DDA*

</div>

<div style="width:50%">

![Raymarch](/media/raymarch.webp)

*Raymarch*

</div>
</div>

#### Quality

*Only for Raymarch.*

Sets the number of raymarching steps. Higher values are more accurate but reduce performance.

### Mode

How values along each ray are combined:

- **Additive** — values accumulate along the ray (default)
- **Max Intensity** — only the highest value along the ray is shown
- **Min Intensity** — only the lowest value along the ray is shown

<div style="display:flex">
<div style="width:33%">

![Additive](/media/additive.webp)

*Additive*

</div>

<div style="width:33%">

![Max Intensity](/media/max_intensity.webp)

*Max Intensity*

</div>

<div style="width:33%">

![Min Intensity](/media/min_intensity.webp)

*Min Intensity*

</div>
</div>

### Transparency

Higher values make the volume more transparent so you can see deeper into the cube.

#### High clip / Low clip

The button next to the slider chooses whether the **low** or **high** values are made transparent first.

<div style="display:flex">
<div style="width:50%">

![Low Clip](/media/low_clip.webp)

*Low Clip*

</div>

<div style="width:50%">

![High Clip](/media/high_clip.webp)

*High Clip*

</div>
</div>

### Transparency scale

The power applied to transparency. 1 is linear; higher values squash lower values, lower values bring them out.

<video src="/docs/media/trans_scale.webm" className="ui-image" autoPlay="true" loop="true" muted="true" playsInline="true">



</video>



### Scale by clip

Transparency normally scales from the dataset minimum to maximum. With **Scale by clip** on, it scales between the cropped values set by [Value cropping](#value-cropping) instead.

> **VIDEO PLACEHOLDER: transparency-controls**
> 
> *Recording of moving the Transparency slider, then toggling clip direction and Scale by clip, with the cube updating live.*

---

## Point cloud

![The Point cloud section of the Plot Settings panel.](/media/point_settings_light.webp)

![The Point cloud section of the Plot Settings panel.](/media/point_settings.webp)

Points are scaled like volumes and support masking and reprojection.

### Point size

Self explanatory

### Scale by value

When on, each point's size depends on its value, so larger values appear larger.

#### Scale intensity

Only shown with **Scale by value**. Controls how strongly value affects size .

<div style="display:flex">
<div style="width:50%">

![DDA](/media/point_cloud_scale.webp)

*Scaled*

</div>

<div style="width:50%">

![Raymarch](/media/point_cloud_no_scale.webp)

*No Scale*

</div>
</div>

### Time dimension scale

Stretches or compresses the time axis. A reset icon appears when it is not 1.

---

## Sphere

![The Sphere section of the Plot Settings panel.](/media/sphere_settings_light.webp)![The Sphere section of the Plot Settings panel.](/media/sphere_settings.webp)

### Displacement mode

- **Surface** — the globe surface is pushed outward by the data value
- **Faces** — each data cell is extruded outward as a block

<div style="display:flex">
<div style="width:50%">

![Surface](/media/disp_surface.webp)

*Surface*

</div>

<div style="width:50%">

![Faces](/media/disp_faces.webp)

*Faces*

</div>
</div>

### Displacement

How far values push outward.

### Offset negatives

When off, values scale from the global minimum. When on, displaces negative values inward.

### Displacement resolution

*Only for Surface mode.*

The mesh resolution of the displaced surface; higher is smoother but may be less performant.

*Recommendation: Make sure interpolate pixels is enabled with this*

---

## Flat map

![The Flat map section of the Plot Settings panel in both Flat and Displace states.](/media/flat_settings_light.webp)

![The Flat map section of the Plot Settings panel in both Flat and Displace states.](/media/flat_settings.webp)

### Flat / Displace

- **Flat** — a classic 2D map (switches the camera to orthographic)
- **Displace** — extrudes each cell by its value into a cell

### Displacement

*Only when displacing*

The extrusion height.

### Offset negatives

*Only when displacing*

<div style="display:flex">
<div style="width:50%">

![Offset](/media/no_offset_zeros.webp)

*Offset Negatives*

</div>

<div style="width:50%">

![No Offset](/media/offset_zeros.webp)

*No Offset*

</div>
</div>

### Rotate

Rotates the displaced map so it can be viewed from above.

## Axis cropping

For volume and point cloud plots, the **Axis Cropping** button in the plot settings opens min/max sliders for each plotted axis. Drag the handles to crop the viewed extent in time, latitude, longitude, or any other dimension.
