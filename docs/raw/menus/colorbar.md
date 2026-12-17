# Colorbar

> Control bounds, colormaps and value scaling.

<video src="/docs/media/colorbar_light.webm" className="ui-image,light-only" autoPlay="true" loop="true" muted="true" playsInline="true">



</video>



<video src="/docs/media/colorbar.webm" className="ui-image,dark-only" autoPlay="true" loop="true" muted="true" playsInline="true">



</video>



## Lower and upper bounds

You can control the lower and upper bounds of your displayed data by clicking and typing different numbers in the input boxes.

### Shift values

Dragging the colorbar itself will also shift the bound values, preserving the range width. A reset icon appears above the colorbar once bounds or a color operation have been changed; click it to restore the defaults.

### Tick count

The **−** / **+** icons above the right end of the colorbar decrease or increase the number of ticks (between 2 and 10, default 5).

## Transfer functions and texture precision

Click <icon name="i-lucide-settings">



</icon>

 to the left (*univariate mode only*) to open the transfer function menu:

![Transfer function panel.](/media/color_settings_light.webp)![Transfer function panel.](/media/color_settings.webp)

Enter an expression such as `abs(x)` and click **Apply Operation** to transform values before coloring.

To save space textures by default are rendered with **8-bit** precision. However, applying transfer functions to high variability data (like precipitation) can reveal a lot of missing information.
This information can be recovered by switched to **16-bit** textures for greater granularity.

The image below is precipitation data raised to the quarter power `x^0.25`. For these kind of operations switching to Float16 is necessary.

<div style="display:flex">
<div style="width:50%">

![Uint8 Texture](/media/uint8.webp)

*Uint8*

</div>

<div style="width:50%">

![Float16 Texture](/media/f16.webp)

*Float16*

</div>
</div>

## Colormaps

![Colormaps panel.](/media/colormaps_light.webp)![Colormaps panel.](/media/colormaps.webp)

Hover the colormap options to preview how your plot will change, then click the one you like to select it.

## Attributes

Clicking on the variable name (at the top of the colorbar) will also display its general attributes.

## Bivariate

In bivariate mode, only one of the variables colors are show. Clicking the colorbar will expand it to show the full bivariate colorspace.
Clicking <icon name="i-ph-swap">



</icon>

 will swap which variable is show in the collapsed view.

See [Bivariate colormaps](/guides/bivariate-colormaps) for changing the colors.

<video src="/docs/media/bivariate_colormap_light.webm" className="ui-image,light-only" autoPlay="true" loop="true" muted="true" playsInline="true">



</video>



<video src="/docs/media/bivariate_colormap.webm" className="ui-image,dark-only" autoPlay="true" loop="true" muted="true" playsInline="true">



</video>
