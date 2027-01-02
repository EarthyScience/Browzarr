import React from 'react'
import '@/components/plots/Plots.css'
import { normalize, parseLoc } from '@/lib/helpers'
import { useGlobalStore } from '@/stores/GlobalStore';
import { hexToRgb, lerpColor, rgbToCss } from '@/lib/colorUtils';
import { useColormapStore } from '@/stores/ColormapStore';
import { usePlotStore } from '@/stores/PlotStore';
import { useShallow } from 'zustand/shallow';
import tunnel from 'tunnel-rat';

export const overLayTunnel = tunnel();

function formatValue(v: number): string {
    if (!isFinite(v)) return String(v);
    const abs = Math.abs(v);
    if (abs === 0) return '0';
    if (abs >= 1e4 || abs < 1e-3) {
        return v.toExponential(3);
    }
    return parseFloat(v.toPrecision(4)).toString();
}

function getColor(val: number, {minVal, maxVal}: {minVal: number, maxVal: number}, cScale: number, cOffset: number, cmap: Uint8Array): string {
    const t = Math.min(Math.max((normalize(val, minVal, maxVal) ?? NaN) * cScale + cOffset, 0), 1);
    if (isNaN(t)) return 'transparent';
    const i = Math.round(t * (cmap.length / 4 - 2)) * 4; // Last texel is the NaN color
    return `rgb(${cmap[i]}, ${cmap[i + 1]}, ${cmap[i + 2]})`;
}

type ColormapState = ReturnType<typeof useColormapStore.getState>

function getBivariateColor(val: number, {minVal, maxVal}: {minVal: number, maxVal: number}, idx: number, c: ColormapState): string {
    const t = Math.min(Math.max(normalize(val, minVal, maxVal) ?? NaN, 0), 1);
    if (isNaN(t)) return 'transparent';
    const steps = c.resolution - 1;
    const end = idx === 0 ? c.bottomRight : c.topLeft; // First variable runs along x, second along y
    return rgbToCss(lerpColor(hexToRgb(c.bottomLeft), hexToRgb(end), Math.round(t * steps) / steps));
}

export interface DisplayDim {
    locs: (number | string)[];
    units: string[];
    names: string[];
}

export const InfoViewer = ({
    loc,
    vals,
    show,
    dimfo    
} : {
    loc: [number, number];
    vals: number[];
    show: boolean;
    dimfo?: DisplayDim;
}) => {
    const {variable, variable2, units, bivariate, valueScales, scalingFactors} = useGlobalStore(useShallow(s => ({
        variable:s.variable, variable2:s.variable2, units:s.units, bivariate:s.bivariate, valueScales:s.valueScales, scalingFactors:s.scalingFactors
    })))
    const {cScale, cOffset} = usePlotStore(useShallow(s => ({cScale:s.cScale, cOffset:s.cOffset})))
    const colors = useColormapStore(s => s)
    const varNames = [variable, variable2].slice(0, 1 + Number(bivariate))
    return (
        <overLayTunnel.In>
        <div
            className='analysis-overlay'
            style={{
                left: `${loc[0] + 14}px`,
                top:  `${loc[1] + 14}px`,
                display: show ? '' : 'none',
            }}
        >
            {
                vals.map((val,idx) =>(
                    <div key={`analysis-${idx}`}>
                        {/* ── Variable name row ──────────────────────────────── */}
                        <div  className='analysis-overlay__var-name'>
                            {varNames[idx] || 'Value'}
                        </div>

                        {/* ── Value + units (centre piece) ───────────────────── */}
                        <div className='analysis-overlay__value'>
                            {valueScales[idx] && <span style={{
                                width: 12, height: 12, borderRadius: 2,
                                background: bivariate
                                    ? getBivariateColor(val, valueScales[idx], idx, colors)
                                    : getColor(val, valueScales[idx], cScale, cOffset, colors.colormap.source.data.data as Uint8Array),
                            }}/>}
                            {formatValue(val * Math.pow(10, scalingFactors[idx] ?? 0))}
                            <span className='analysis-overlay__units'>{units[idx]}</span>
                        </div>
                    </div>
                ))
            } 
                    {/* ── Spatial coordinate location row ────────────────── */}
                    {dimfo && <div className='analysis-overlay__coords'>
                        { dimfo.names.map((val, idx) => (
                            <div key={idx}>
                            <span className='analysis-overlay__coord-item'>
                                <span className='analysis-overlay__coord-label'>{val}</span>
                                {parseLoc(dimfo.locs[idx], dimfo.units[idx])}
                            </span>
                            {idx+1 != dimfo.names.length && <span className='analysis-overlay__coord-sep'>/</span>}
                            </div>
                        ))

                        }
                    </div>}
        </div>
        </overLayTunnel.In>
    )
}
