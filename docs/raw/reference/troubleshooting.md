# Troubleshooting

> Common problems and how to fix them.

Symptom → cause → fix, in the order you are most likely to hit them.

## A remote store fails to load

**Cause** — the host does not send CORS headers that allow the Browzarr origin.
**Fix** — configure the bucket/host (see [Remote data](/guides/remote-data)). Test with the browser dev tools *Network* tab: failed preflight/`OPTIONS` requests confirm CORS.

## Store loads in Python but not in Browzarr

**Cause** — usually CORS (Python clients ignore it), or metadata Browzarr cannot parse (missing `zarr.json`/`.zmetadata`, exotic codecs).
**Fix** — add consolidated metadata, check the codec list in [Supported formats](/reference/supported-formats).

## Plot is blank or shows only fill values

**Cause** — the colorbar bounds may sit outside your data range, or the variable uses a `_FillValue`/`scale_factor` that is not applied.
**Fix** — reset the colorbar bounds (see [Colorbar](/menus/colorbar)); check the variable attributes.

## Error messages

<table>
<thead>
  <tr>
    <th>
      Error
    </th>
    
    <th>
      Meaning
    </th>
  </tr>
</thead>

<tbody>
  <tr>
    <td>
      CORS Error
    </td>
    
    <td>
      The host blocked the request — see above
    </td>
  </tr>
  
  <tr>
    <td>
      Resource Not Found
    </td>
    
    <td>
      Wrong URL/path (HTTP 404)
    </td>
  </tr>
  
  <tr>
    <td>
      Failed to Fetch Zarr Store
    </td>
    
    <td>
      Store path or network problem
    </td>
  </tr>
  
  <tr>
    <td>
      Unsupported Data Type
    </td>
    
    <td>
      Only Float16/32/64 and (u)Int8/16/32 arrays are supported
    </td>
  </tr>
  
  <tr>
    <td>
      Out of Memory
    </td>
    
    <td>
      The tab ran out of memory — see below
    </td>
  </tr>
  
  <tr>
    <td>
      Requested too Much Memory
    </td>
    
    <td>
      Too much data in a single request; slice smaller and open an issue
    </td>
  </tr>
  
  <tr>
    <td>
      Unrecognized Projection String
    </td>
    
    <td>
      The projection string passed for reprojection is invalid
    </td>
  </tr>
  
  <tr>
    <td>
      Invalid GLSL Code
    </td>
    
    <td>
      A custom color operation failed to compile (GLSL or WGSL, depending on renderer); check the attached message
    </td>
  </tr>
  
  <tr>
    <td>
      1D Transect Unavailable
    </td>
    
    <td>
      Transects are disabled with face displacement on the sphere plot
    </td>
  </tr>
</tbody>
</table>

> **IMAGE PLACEHOLDER: error-message**
> 
> *Screenshot of a typical in-app error (e.g. CORS Error) with its explanation.*

## Downloads are slow

**Cause** — chunks too small (per-request overhead) or too large (over-fetching).
**Fix** — re-chunk to 1–10 MB aligned to your slice pattern; subset with the [variable sliders](/menus/variable-selection) before plotting.

## The tab crashes on a very large variable

**Cause** — the browser tab runs out of memory.
**Fix** — slice before plotting, coarsen on load, enable [performance mode](/getting-started/landing#performance-mode) (optionally only while moving), try a Chromium browser (often more forgiving).

## Analytics (WebGPU) is unavailable

The app shows *WebGPU Not Available* in the analysis panel (plots still render via WebGL).
**Cause** — browser/OS does not expose WebGPU, or no GPU is available (VM, remote desktop).
**Fix** — use a recent Chrome/Edge on native hardware; see [Browser support](/reference/browser-support).

## Port is already in use (npm/Julia app)

Browzarr defaults to port `3000` and automatically picks the next free one. To pin a port: `browzarr --port 8080` (or set `PORT`).
