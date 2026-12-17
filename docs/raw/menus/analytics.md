# Analytics

> Powered WebGPU analytics

## Analytic Options

> **IMAGE PLACEHOLDER: analytics-panel**
> 
> *Screenshot of the analytics panel with a Mean reduction over time selected, next to the resulting 2D map.*

## Built-in operations

Choose an **Operation**, an **Axis** to operate along, and click **Execute**. The result is rendered out in the plot.

<table>
<thead>
  <tr>
    <th>
      Variables
    </th>
    
    <th>
      Category
    </th>
    
    <th>
      Operations
    </th>
  </tr>
</thead>

<tbody>
  <tr>
    <td>
      One
    </td>
    
    <td>
      Dimension Reduction (3D data only)
    </td>
    
    <td>
      <strong>
        Mean
      </strong>
      
      , <strong>
        Min
      </strong>
      
      , <strong>
        Max
      </strong>
      
      , <strong>
        Standard Deviation
      </strong>
      
      , <strong>
        Linear Slope
      </strong>
    </td>
  </tr>
  
  <tr>
    <td>
      One
    </td>
    
    <td>
      Keep Dims
    </td>
    
    <td>
      <strong>
        Convolution
      </strong>
      
      , <strong>
        CUMSUM
      </strong>
    </td>
  </tr>
  
  <tr>
    <td>
      Two
    </td>
    
    <td>
      Dimension Reduction (3D data only)
    </td>
    
    <td>
      <strong>
        Correlation
      </strong>
      
      , <strong>
        Linear Slope
      </strong>
      
      , <strong>
        Covariance
      </strong>
    </td>
  </tr>
  
  <tr>
    <td>
      Two
    </td>
    
    <td>
      Keep Dims
    </td>
    
    <td>
      <strong>
        Convolution
      </strong>
    </td>
  </tr>
</tbody>
</table>

For two variables, click **Use Two Variables**  and pick a **Second Variable**.

For **CUMSUM** and **Linear Slope**, the **Rev.** switch reverses the direction of the operation.

### Convolution

Convolution applies a **Kernel Op.** (Mean, Min, Max, Standard Deviation for one variable; Correlation, Linear Slope, Covariance for two) over a moving window. Set the kernel **Size** and **Depth** (odd numbers; Depth only for 3D data). A kernel visualizer shows the neighborhood the kernel covers.

### Chaining operations

After an operation runs, the current variable shows as **Current**, and further operations are applied to the newly generated data (including after reductions along non-time axes, and when going from a 2D result back to a 3D one). The reset icon next to it returns to the original variable.

> **VIDEO PLACEHOLDER: chaining-operations**
> 
> *Recording of running Mean over time, then a convolution on the result, then resetting to the original variable.*

## Custom shaders

For full control, click **Open Shader Editor** to write custom **WGSL** compute code:

- Templates (**Get started with presets**) are provided as a starting point
- The editor lists the available globals (axis, kernel size/depth, input/output arrays, etc.) with their current values

> **IMAGE PLACEHOLDER: shader-editor**
> 
> *Screenshot of the shader editor with a preset loaded, the globals list on the left and the Inject button.*
