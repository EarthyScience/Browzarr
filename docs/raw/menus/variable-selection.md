# Variable selection

> Select only data that fits.

After loading a dataset, click <icon name="i-lucide-variable">



</icon>

 to open a list of variables on the dataset.
![The variable selection panel.](/media/variables_light.webp)![The variable selection panel.](/media/variables.webp)

## Data Selection

Clicking a variable will open a data selection pane. This window is used to preprocess data before loading it into the app.

![The data processing panel.](/media/data_process_light.webp)![The data processing panel.](/media/data_process.webp)

### Options

- **Bivariate Plot** — pick a second variable with the same shape to plot both together (see [Colorbar](/menus/colorbar)). With bivariate enabled, **Share Scale** makes both variables use a common value range.
- **Coarsen** — downsample on load. **Temporal Coarsening** and **Spatial Coarsening** take a factor `n`; the factor applied is `2 x n`. Each resulting pixel is an average of the surrounding pixels based on the factor.
- **Compress** — compress data to save memory at the cost of slightly longer load times.

### Memory and cache

If the amount of requested data exceeds the current memory allocated for the cache (default: **200MB**) a warning will pop-up and you will be unable to plot.
Increase the cache by adjusting the slider (Adding up to an additional **1000MB**) or enter it manually in the field (Unbounded ceiling).

<callout icon="i-lucide-lightbulb">

While most memory limitations are handled on Browzarrs end. Firefox is more flexible for very large datasets (*Greater than 2GB in F16*) than chromium browsers

</callout>

## Active dimensions

Under **Active Dimensions** a slider is shown for every plotted dimension; use them to select an appropriate range along each dimension before plotting. Dimensions not being plotted are listed under **Collapsed dimensions**. A warning appears if the same dimension is assigned to multiple axes.

<callout icon="i-lucide-lightbulb">

Slicing early keeps memory usage low: only the chunks that intersect your selected range are downloaded.

</callout>

### Plot

When you are content with your data selection click:

<button dataSlot="button" dataVariant="default" dataSize="default" className="inline-flex,shrink-0,items-center,max-w-[100px],justify-center,gap-2,rounded-md,text-sm,font-medium,whitespace-nowrap,transition-all,outline-none,focus-visible:border-ring,focus-visible:ring-[3px],focus-visible:ring-ring/50,disabled:pointer-events-none,disabled:opacity-50,aria-invalid:border-destructive,aria-invalid:ring-destructive/20,dark:aria-invalid:ring-destructive/40,[&_svg]:pointer-events-none,[&_svg]:shrink-0,[&_svg:not([class*='size-'])]:size-4,bg-primary,hover:bg-primary/90,h-9,px-4,py-2,has-[>svg]:px-3,relative,overflow-hidden,bg-linear-to-tr,from-pink-500,to-yellow-500,text-white,w-full,cursor-pointer,shadow-sm">
<span className="relative,z-10,inline-flex,items-center,gap-2">

Plot

</span>
</button>
