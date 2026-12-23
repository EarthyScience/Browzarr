"use client";

import React from 'react'
import { useShallow } from 'zustand/shallow'
import { usePlotTransform } from '@/hooks'
import { getGroupProps } from '@/lib/plotTransform'
import { usePlotStore } from '@/stores/PlotStore'
import { usePlotTransformStore } from '@/stores/PlotTransformStore'

const AXIS_LENGTH = 1.5;

/** Rotates and mirrors its children for display. Everything inside stays in data space. */
export const TransformGroup = ({ children }: { children: React.ReactNode }) => {
    const { rotateFlat, plotType } = usePlotStore(useShallow(s => ({ rotateFlat: s.rotateFlat, plotType: s.plotType })))
    const showTransformAxis = usePlotTransformStore(s => s.showTransformAxis)
    const { scale, rotation } = getGroupProps(usePlotTransform())
    return (
        <group rotation={[rotateFlat ? -Math.PI / 2 : 0, 0, 0]}>
            {showTransformAxis && plotType !== 'sphere' && <axesHelper args={[AXIS_LENGTH]} />}
            <group scale={scale}>
                <group rotation={rotation}>
                    {children}
                </group>
            </group>
        </group>
    )
}
