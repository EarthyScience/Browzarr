"use client";

import React, { useMemo } from 'react'
import { useShallow } from 'zustand/shallow'
import { usePlotTransform } from '@/hooks'
import { getOrientationMatrix } from '@/lib/plotTransform'
import { usePlotStore } from '@/stores/PlotStore'
import { usePlotTransformStore } from '@/stores/PlotTransformStore'

const AXIS_LENGTH = 1.5;

/** Rotates and mirrors its children for display. Everything inside stays in data space. */
export const TransformGroup = ({ children }: { children: React.ReactNode }) => {
    const { rotateFlat, plotType } = usePlotStore(useShallow(s => ({ rotateFlat: s.rotateFlat, plotType: s.plotType })))
    const showTransformAxis = usePlotTransformStore(s => s.showTransformAxis)
    const orientation = usePlotTransform()
    const matrix = useMemo(() => getOrientationMatrix(orientation), [orientation])
    return (
        <group rotation={[rotateFlat ? -Math.PI / 2 : 0, 0, 0]}>
            {showTransformAxis && plotType !== 'sphere' && <axesHelper args={[AXIS_LENGTH]} />}
            <group matrix={matrix} matrixAutoUpdate={false}>
                {children}
            </group>
        </group>
    )
}
