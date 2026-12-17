# Floating menu

> View, transect, export and performance controls over the plot.

The floating menu overlays the plot area once data is plotted. Use the <icon name="i-ri-menu-2-line">



</icon>

 / <icon name="i-ri-close-large-line">



</icon>

 button to collapse or expand it.

<table>
<thead>
  <tr>
    <th>
      Button
    </th>
    
    <th>
      Name
    </th>
    
    <th>
      What it does
    </th>
  </tr>
</thead>

<tbody>
  <tr>
    <td>
      <icon name="i-ic-round-flip-camera-ios" className="icon-lg">
        
      </icon>
    </td>
    
    <td>
      <strong>
        Reset camera
      </strong>
    </td>
    
    <td>
      Returns the camera to its default position
    </td>
  </tr>
  
  <tr>
    <td>
      <icon name="i-cil-grid" className="icon-lg">
        
      </icon>
      
       / <icon name="i-icon-park-outline-perspective" className="icon-lg">
        
      </icon>
    </td>
    
    <td>
      <strong>
        Orthographic / Perspective
      </strong>
    </td>
    
    <td>
      Toggles the camera projection. The icon shows the current mode
    </td>
  </tr>
  
  <tr>
    <td>
      <icon name="i-codicon-graph-line" className="icon-lg">
        
      </icon>
    </td>
    
    <td>
      <strong>
        Plot lines
      </strong>
    </td>
    
    <td>
      Enables transect selection: click the volume to view 1D line plots through the given dimension. The icon glows gold while active
    </td>
  </tr>
  
  <tr>
    <td>
      <icon name="i-ion-image" className="icon-lg">
        
      </icon>
    </td>
    
    <td>
      <strong>
        Export images and animations
      </strong>
    </td>
    
    <td>
      Saves a static image or an animation. See <a href="/guides/animation-and-export">
        Animation & export
      </a>
      
       for a full guide
    </td>
  </tr>
  
  <tr>
    <td>
      <icon name="i-bi-box-arrow-up-right" className="icon-lg">
        
      </icon>
    </td>
    
    <td>
      <strong>
        Export parameters
      </strong>
    </td>
    
    <td>
      Exports the plot state as JSON or a sharable URL
    </td>
  </tr>
  
  <tr>
    <td>
      <icon name="i-ic-outline-rocket-launch" className="icon-lg">
        
      </icon>
    </td>
    
    <td>
      <strong>
        Performance mode
      </strong>
    </td>
    
    <td>
      Lowers the render resolution for large datasets. The icon represents computer speed
    </td>
  </tr>
</tbody>
</table>

## Plot lines

Transect selection is unavailable when the data is flat (no dimension to cut through), or when **Displace faces** is used on a sphere or flat map.

## Export parameters

Choose what to export from the **Export State** dropdown:

- **Full State** — dataset, variable, plot, colormap and slice settings
- **Keyframes** — the animation keyframes
- **Camera** — the camera position and zoom

Then choose how:

<table>
<thead>
  <tr>
    <th>
      Button
    </th>
    
    <th>
      Result
    </th>
  </tr>
</thead>

<tbody>
  <tr>
    <td>
      <strong>
        Copy
      </strong>
    </td>
    
    <td>
      Copies the JSON to the clipboard
    </td>
  </tr>
  
  <tr>
    <td>
      <strong>
        Save
      </strong>
    </td>
    
    <td>
      Downloads the JSON as a file
    </td>
  </tr>
  
  <tr>
    <td>
      <strong>
        URL
      </strong>
    </td>
    
    <td>
      Copies a link that reopens Browzarr in the same state (not available for <strong>
        Keyframes
      </strong>
      
      )
    </td>
  </tr>
</tbody>
</table>

<callout icon="i-lucide-info">

Datasets loaded from local files can't be restored from a URL, because the link has no access to your disk.

</callout>

## Performance mode

For complex or high resolution scenes, render resolution can be reduced to increase performance and interactivity. Each icon represents the speed of the computer.

Turn on **Only while moving** to render at full resolution while the camera is still, and drop to the selected level only while you rotate or pan.

<div style="display:flex">
<div style="width:50%">

![Normal DPR.](/media/rocket_light.webp)![Normal DPR.](/media/rocket.webp)

*Normal DPR*

</div>

<div style="width:50%">

![Low DPR.](/media/snail_light.webp)![Low DPR.](/media/snail.webp)

*Low DPR*

</div>
</div>
