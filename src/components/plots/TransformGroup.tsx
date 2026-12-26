"use client";

import React, { useMemo } from 'react'
import { usePlotTransform } from '@/hooks'
import { getOrientationMatrix } from '@/lib/plotTransform'
import { usePlotStore } from '@/stores/PlotStore'
import { usePlotTransformStore } from '@/stores/PlotTransformStore'

const AXIS_LENGTH = 1.5;

/** Rotates and mirrors its children for display. Everything inside stays in data space. */
export const TransformGroup = ({ children }: { children: React.ReactNode }) => {
    const plotType = usePlotStore(s => s.plotType)
    const showTransformAxis = usePlotTransformStore(s => s.showTransformAxis)
    const orientation = usePlotTransform()
    const matrix = useMemo(() => getOrientationMatrix(orientation), [orientation])
    return (
        <>
            {showTransformAxis && plotType !== 'sphere' && <axesHelper args={[AXIS_LENGTH]} />}
            <group matrix={matrix} matrixAutoUpdate={false}>
                {children}
            </group>
        </>
    )
}
