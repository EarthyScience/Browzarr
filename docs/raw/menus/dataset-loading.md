# Dataset loading

> Load curated, remote, or local datasets.

Click the <icon name="i-lucide-database">



</icon>

 icon in the main menu. The popover offers:

- **Explore Datasets** — opens a catalog of curated remote datasets ready to access and browse.
- **Remote** — a quick URL input for remote datasets. Accepts all formats.
- **Local** — a quick file picker with a **Zarr / NC/TIFF** switch

## Curated catalog

![Remote Data Catalog.](/media/catalog_light.webp)![Remote Data Catalog.](/media/catalog.webp)

## Remote store by URL

For protected Zarr stores, an authentication preset can be chosen: **None**, **Bearer**, **Basic** or **API Key**.

<callout icon="i-lucide-shield-alert">

The store must allow cross-origin requests from the Browzarr origin (**CORS**). If a remote store fails to load, CORS is the most common culprit — see [Remote data](/guides/remote-data).

</callout>

## Local data

Under **Local**, use the **Zarr / NC/TIFF** switch to open data from your own disk:

- **Zarr** — select a local `.zarr` folder or equivalent *(folder upload support is absent in older Safari)*
- **NC/TIFF** — a single NetCDF (`.nc`, `.netcdf`, `.nc3`, `.nc4`) or GeoTIFF (`.tif`, `.tiff`, `.geotiff`, `.gtif`) file

See [Local data](/guides/local-data) for details and layout requirements.

## What you see after loading

Once a dataset is selected, Browzarr parses the store's metadata and shows the available variables. From there, continue with [Variable selection](/menus/variable-selection).

> **IMAGE PLACEHOLDER: dataset-modal**
> 
> *Three-panel figure: the Remote Zarr catalog tab, the Icechunk tab with the Settings section open, and the Local tab.*
