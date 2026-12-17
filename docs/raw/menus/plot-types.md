# Plot types

> Every plot type and its dimension requirements.

Open the plot type menu (**Change plot type**) from the main menu. Browzarr picks a default type based on the dimensions of the selected variable; you can switch types whenever the data allows.

<table>
<thead>
  <tr>
    <th>
      Plot type
    </th>
    
    <th>
      Icon
    </th>
    
    <th>
      Typical dimensions
    </th>
    
    <th>
      Description
    </th>
  </tr>
</thead>

<tbody>
  <tr>
    <td>
      <strong>
        Volume (data cube)
      </strong>
    </td>
    
    <td>
      <code>
        cube
      </code>
    </td>
    
    <td>
      <code>
        (x, y, t)
      </code>
    </td>
    
    <td>
      Interactive 3D cube; slice along any axis
    </td>
  </tr>
  
  <tr>
    <td>
      <strong>
        Sphere
      </strong>
    </td>
    
    <td>
      <code>
        sphere
      </code>
    </td>
    
    <td>
      <code>
        (lat, lon[, t])
      </code>
    </td>
    
    <td>
      Data projected onto a 3D globe
    </td>
  </tr>
  
  <tr>
    <td>
      <strong>
        Flat map
      </strong>
    </td>
    
    <td>
      <code>
        square
      </code>
    </td>
    
    <td>
      <code>
        (lat, lon[, t])
      </code>
    </td>
    
    <td>
      Rectangular 2D projection
    </td>
  </tr>
  
  <tr>
    <td>
      <strong>
        Point cloud
      </strong>
    </td>
    
    <td>
      <code>
        grid
      </code>
    </td>
    
    <td>
      <code>
        (x, y, t)
      </code>
    </td>
    
    <td>
      Each value rendered as a 3D point
    </td>
  </tr>
</tbody>
</table>

> **IMAGE PLACEHOLDER: plot-type-gallery**
> 
> *2x2 grid of the same variable rendered as cube, sphere, flat map and point cloud, each labelled.*

## Choosing a type

- If your variable has a **time** dimension, any spatial type can be animated
- Use **cube** to explore the full spatio-temporal structure first, then switch to **sphere**/**flat** for presentation-quality maps

## Limitations

- For 2D (flat) variables only **Sphere** and **Flat map** are offered; **Volume** and **Point cloud** are hidden
- If the selection exceeds ~30 million values, the point cloud button is highlighted with an **Expect poor performance** warning
- Sphere/flat projections require regular (or at least resolvable) lat/lon coordinates
- Very large point clouds benefit from [performance mode](/getting-started/landing#performance-mode)
