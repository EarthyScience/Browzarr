# Animation and export

> Keyframes, animation playback, and image/video export.

## Exporting static images

> **IMAGE PLACEHOLDER: export-dialog**
> 
> *Screenshot of the export settings dialog with Include Colorbar and Set Resolution expanded.*

Click the image icon (**Export view as Image**) in the navigation bar to open the export settings:

- **Titles** — **Main Title**, **Colorbar Label** and **Colorbar Units** (one of each per variable in bivariate mode)
- **Include Background** and **Include Axis**
- **Include Colorbar** — draws the colorbar and tick labels into the exported image, with **Colorbar Location** (`left`, `right`, `top`, `bottom`; corners in bivariate mode) and **Number of Ticks**
- **Set Resolution** — export at a custom **Width** × **Height**; hover **Preview Extent** to see the exported region. Otherwise, **Double Resolution** exports at twice the plot size

Under **Export As**, keep the switch on **Image** and click **Export**. The plot, axes and colorbar are composited off-screen and downloaded as `browzarr-plot.png`. Images are always exported at the highest quality (only an animation **Preview** renders at reduced quality).

> **IMAGE PLACEHOLDER: exported-figure**
> 
> *An exported figure with title, colorbar and units, as it would appear in a paper.*

## Animation

Open **Animation Settings** in the export menu:

- **Frames** and **FPS** — length and frame rate of the video (frames default to the length of the selected time range)
- **Orbit** — rotate the camera during the animation, with **Orbit Degrees**, **Direction** and **Ping-Pong**
- **Animate Time** — step through the time dimension, with **Time FPS** and **Loop Time**
- **Preview** / **Final** — fast low-quality test render vs. full-quality output

Then set the switch under **Export As** to **Animation** and click **Export**. Frames are rendered (including the colorbar) and encoded with ffmpeg in the browser to `browzarr-animation.mp4`, ready for presentations or papers.

## Keyframes

Open the **Keyframe Editor** from **Animation Settings**. Each keyframe captures the *entire current state* (camera, visuals, time and other animatable settings) as one snapshot; playback interpolates between them, and only properties that actually changed are interpolated.

- **Add new Keyframe** — record the current state at the current frame (on an existing keyframe, overwrites it)
- **Click a keyframe** — jump to its state; **drag** it to move it along the timeline
- **Right-click a keyframe** — **Update with current scene**, **Move to current frame** or **Delete**
- **Clear all Keyframes**, previous/next keyframe, **Play/Pause** the full animation, and set the number of frames

> **VIDEO PLACEHOLDER: keyframe-editor**
> 
> *Recording of adding three keyframes (camera, colormap bounds, cropping), dragging one, then playing the result.*

### Tracks

Expand **Tracks** under the main timeline to see one row per property that changes between keyframes, grouped into visual, camera and time changes. Each row has its own sub-keyframe markers (for example *Color Offset*, *Value Transfer Range*, *X Range*, *Longitude Extent*).

- **Right-click a marker** to see its value, edit it directly, or **Update with current scene**
- Sub-keyframe markers move together with their main keyframe marker

> **IMAGE PLACEHOLDER: keyframe-tracks**
> 
> *Screenshot of the expanded Tracks section with several property rows and one context menu open on a marker.*

Recommended workflow: keyframe camera moves first, then change colors, slicing or opacity. Note that **Orbit** overrides keyframed camera motion and **Animate Time** overrides keyframed time changes.

<callout icon="i-lucide-lightbulb">

For reproducible figures, fix the colorbar bounds manually before exporting — otherwise each frame may autoscale its range.

</callout>
