"use client";

import React, { useMemo } from 'react'
import * as THREE from 'three'
import { usePlotTransform } from '@/hooks'
import { AXIS_COLORS, getOrientationMatrix } from '@/lib/plotTransform'
import { usePlotStore } from '@/stores/PlotStore'

const AXIS_LENGTH = 1.5;

// The canvas outputs linear values as they are, so skip the conversion from sRGB to match the CSS colors
const [X_COLOR, Y_COLOR, Z_COLOR] = AXIS_COLORS.map(color => new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace))
const setHelperColors = (helper: THREE.AxesHelper | null) => { helper?.setColors(X_COLOR, Y_COLOR, Z_COLOR) }

export const TransformGroup = ({ children }: { children: React.ReactNode }) => {
    const plotType = usePlotStore(s => s.plotType)
    const showTransformAxis = usePlotStore(s => s.showTransformAxis)
    const orientation = usePlotTransform()
    const matrix = useMemo(() => getOrientationMatrix(orientation), [orientation])
    return (
        <>
            {showTransformAxis && plotType !== 'sphere' && <axesHelper ref={setHelperColors} args={[AXIS_LENGTH]} />}
            <group matrix={matrix} matrixAutoUpdate={false}>
                {children}
            </group>
        </>
    )
}
