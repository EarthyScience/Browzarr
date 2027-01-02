"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import * as THREE from 'three/webgpu'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineSegments2 } from 'three/addons/lines/webgpu/LineSegments2.js';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import { useShallow } from 'zustand/shallow'
import { useAnalysisStore } from '@/stores/AnalysisStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { useImageExportStore } from '@/stores/ImageExportStore';
import { usePlotStore } from '@/stores/PlotStore';
import { useZarrStore } from '@/stores/ZarrStore';
import { useAxisIndices, useDimAxis, usePlotTransform } from '@/hooks';
import { parseLoc, coarsenFlatArray } from '@/lib/helpers';
import { flip as flipAxis, type DisplayAxis } from '@/lib/plotTransform';
import { useCSSVariable } from '../ui';
import { CanvasText } from './utils/CanvasText';

const INITIAL_RESOLUTION = 7;
const MAX_RESOLUTION = 20;
const MIN_RESOLUTION = 1;
const MAX_TIME_RESOLUTION = 3;
const LINE_WIDTH = 2;
const TICK_LENGTH = 0.05;
const EDGE_GAP = TICK_LENGTH / 2; // Gap between the plot and its axes. Lines overhang by this much so they meet at corners
const TITLE_SIZE = 0.08;
const BUTTON_SIZE = 0.15;
const PC_GLOBAL_SCALE_DIVISOR = 500;
const FULL_RANGE = [-1, 1];

type Dim = {
    values: ArrayLike<any>;
    name?: string;
    units?: string;
}

type AxisData = {
    dim: Dim;
    half: number;           // Half the world length of the full axis
    range?: number[];       // Visible part of the axis, within [-1, 1]
    reversed?: boolean;     // Values run from high to low index
    indexShift?: number;    // Offsets the labels while animating
}

type AxisProps = AxisData & {
    vertical?: boolean;
    flip?: boolean;         // Horizontal: drawn right to left. Vertical: labels sit on the left
} & Pick<ThreeElements['group'], 'position' | 'rotation'>

type AxisText = Record<string, string | undefined> // Edited titles by dimension name

/** Lets the flat and cube axes share edited titles */
const AxisTextContext = createContext<{
    axisText: AxisText
    setAxisText: React.Dispatch<React.SetStateAction<AxisText>>
}>({ axisText: {}, setAxisText: () => {} })

const setCursor = (cursor: string) => { document.body.style.cursor = cursor }

const TextButton = (props: React.ComponentProps<typeof CanvasText>) => (
    <CanvasText
        {...props}
        onPointerEnter={() => setCursor('pointer')}
        onPointerLeave={() => setCursor('default')}
    />
)

/** Text that can be edited by typing once startEditing is called. Enter or any pointer press ends the edit */
const useEditableText = (initial: string) => {
    const { axisText, setAxisText } = useContext(AxisTextContext)
    const [editing, setEditing] = useState(false)
    const text = axisText[initial] ?? initial

    useEffect(() => {
        if (!editing) return
        const setText = (update: (x: string) => string) =>
            setAxisText(prev => ({ ...prev, [initial]: update(prev[initial] ?? initial) }))
        const stopEditing = () => {
            setEditing(false)
            setText(x => x.trim() ? x : initial) // An empty title could not be clicked again
        }
        const onKeyDown = (e: KeyboardEvent) => {
            // Leave browser shortcuts alone, but AltGr also reports ctrl on Windows
            if ((e.ctrlKey || e.metaKey) && !e.getModifierState('AltGraph')) return
            if (e.key === 'Enter') stopEditing()
            else if (e.key === 'Backspace') setText(x => Array.from(x).slice(0, -1).join(''))
            else if (Array.from(e.key).length === 1) setText(x => x + e.key) // Named keys like 'Shift' are longer
            else return
            e.preventDefault()
            e.stopPropagation()
        }
        // Capture, so nothing else can swallow or react to the events first
        window.addEventListener('keydown', onKeyDown, true)
        window.addEventListener('pointerdown', stopEditing, true)
        return () => {
            window.removeEventListener('keydown', onKeyDown, true)
            window.removeEventListener('pointerdown', stopEditing, true)
        }
    }, [editing, initial, setAxisText])

    return { text, isEditing: editing, displayText: editing ? `${text}|` : text, startEditing: () => setEditing(true) }
}

const Axis = ({ dim, half, range = FULL_RANGE, vertical = false, flip = false, reversed = false, indexShift = 0, ...groupProps }: AxisProps) => {
    const { values, name = '', units } = dim
    const [low, high] = range
    const hideAxisControls = useImageExportStore(s => s.hideAxisControls)
    const [resolution, setResolution] = useState(INITIAL_RESOLUTION)
    const [timeResolution, setTimeResolution] = useState(0)
    const [verboseTime, setVerboseTime] = useState(false)
    const { text: axisName, displayText: axisTitle, isEditing, startEditing } = useEditableText(name)
    const isTime = units?.toLowerCase().includes('since')

    const cssColor = useCSSVariable('--text-plot')
    const color = useMemo(() => cssColor ? `#${new THREE.Color(cssColor).getHexString()}` : undefined, [cssColor])

    // along = distance along the axis, out = distance away from the plot
    const at = (along: number, out: number): [number, number, number] => vertical
        ? [flip ? -out : out, along, 0]
        : [flip ? -along : along, -out, 0]

    const ticks = resolution > 1
        ? Array.from({ length: resolution }, (_, i) => i / (resolution - 1))
            .filter(t => t >= (low + 1) / 2 && t <= (high + 1) / 2)
        : []
    const tickPos = (t: number) => half * (2 * t - 1)

    const points = [
        ...at(low * half - EDGE_GAP, 0), ...at(high * half + EDGE_GAP, 0),
        ...ticks.flatMap(t => [...at(tickPos(t), 0), ...at(tickPos(t), TICK_LENGTH)]),
    ]
    const pointsKey = points.join()
    const material = useMemo(() => new THREE.Line2NodeMaterial({ color: color ?? 0, linewidth: LINE_WIDTH }), [color])
    const lines = useMemo(
        () => new LineSegments2(new LineSegmentsGeometry().setPositions(pointsKey.split(',').map(Number)), material),
        [pointsKey, material]
    )
    useEffect(() => () => material.dispose(), [material])
    useEffect(() => () => lines.geometry.dispose(), [lines])

    const getLabel = (t: number) => {
        const idx = (Math.round((reversed ? 1 - t : t) * (values.length - 1)) + indexShift) % values.length
        return parseLoc(values[idx] ?? 0, units, verboseTime, timeResolution)
    }
    const getAnchor = (t: number) => {
        if (vertical) return flip ? 'right' : 'left'
        if (t > 0 && t < 1) return 'center'
        return (t === 0) === flip ? 'right' : 'left' // Keep the end labels within the axis
    }
    const buttonOffset = axisName.length * TITLE_SIZE / 2 + 0.1
    
    return (
        <group {...groupProps}>
            <primitive object={lines} />
            {ticks.map(t => (
                <CanvasText
                    key={t}
                    color={color}
                    fontSize={isTime ? 0.04 : 0.05}
                    anchorX={getAnchor(t)}
                    anchorY={vertical ? 'middle' : 'top'}
                    position={at(tickPos(t), vertical ? 0.07 : TICK_LENGTH)}
                >
                    {getLabel(t)}
                </CanvasText>
            ))}
            <group position={at((low + high) / 2 * half, vertical ? 0.32 : 0.206)} rotation={[0, 0, vertical ? Math.PI / 2 : 0]}>
                <CanvasText 
                    color={color} 
                    fontSize={TITLE_SIZE} 
                    onDoubleClick={startEditing}
                    background={isEditing ? '#9999' : undefined}
                >{axisTitle}</CanvasText>
                <group visible={!hideAxisControls}>
                    {resolution < MAX_RESOLUTION &&
                        <TextButton color={color} fontSize={BUTTON_SIZE} position={[buttonOffset, 0, 0]} onClick={() => setResolution(x => x + 1)}>+</TextButton>}
                    {resolution > MIN_RESOLUTION &&
                        <TextButton color={color} fontSize={BUTTON_SIZE} position={[-buttonOffset, 0, 0]} onClick={() => setResolution(x => x - 1)}>-</TextButton>}
                    {isTime && !vertical && <>
                        {timeResolution < MAX_TIME_RESOLUTION &&
                            <TextButton color={color} fontSize={TITLE_SIZE} position={[buttonOffset / 2, -0.16, 0]} onClick={() => setTimeResolution(x => x + 1)}>⇒</TextButton>}
                        <TextButton color={color} fontSize={TITLE_SIZE * 0.66} position={[0, -0.09, 0]} onClick={() => setVerboseTime(x => !x)}>① ⮀ Ⓐ</TextButton>
                        {timeResolution > 0 &&
                            <TextButton color={color} fontSize={TITLE_SIZE} position={[-buttonOffset / 2, -0.16, 0]} onClick={() => setTimeResolution(x => x - 1)}>⇐</TextButton>}
                    </>}
                </group>
            </group>
        </group>
    )
}

/** Slices, names and units of the plotted dimensions */
const useDims = () => {
    const { names, units } = useGlobalStore(useShallow(s => ({ names: s.axisDimNames, units: s.axisDimUnits })))
    const { xIdx, yIdx, zIdx } = useAxisIndices()
    const { xArray, yArray, zArray } = useDimAxis()
    const toDim = (values: ArrayLike<any> | undefined, idx: number): Dim => ({ values: values ?? [], name: names[idx], units: units[idx] })
    return { x: toDim(xArray, xIdx), y: toDim(yArray, yIdx), z: toDim(zArray, zIdx) }
}

/** Picks the data axis lying along a displayed axis, in displayed orientation */
const toDisplay = (axes: AxisData[], { source, reversed }: DisplayAxis) => {
    const { range = FULL_RANGE, ...axis } = axes[source]
    return { ...axis, reversed, range: reversed ? [-range[1], -range[0]] : range }
}

const CubeAxis = () => {
    const { dataShape, shape } = useGlobalStore(useShallow(s => ({ dataShape: s.dataShape, shape: s.shape })))
    const { xRange, yRange, zRange, plotType, timeScale, animProg, coarsen } = usePlotStore(useShallow(s => ({
        xRange: s.xRange, yRange: s.yRange, zRange: s.zRange, plotType: s.plotType,
        timeScale: s.timeScale, animProg: s.animProg, coarsen: s.coarsen
    })))
    const displayAxes = usePlotTransform()
    const dims = useDims()
    const [xValues, yValues, zValues] = [dims.x.values, dims.y.values, dims.z.values]
    const { x, y, z } = useMemo(() => {
        if (!coarsen) return { x: xValues, y: yValues, z: zValues }
        const { kernelDepth, kernelSize } = useZarrStore.getState()
        return {
            x: coarsenFlatArray(xValues, kernelSize),
            y: coarsenFlatArray(yValues, kernelSize),
            z: coarsenFlatArray(zValues, kernelDepth),
        }
    }, [xValues, yValues, zValues, coarsen])

    // Keep the axes on the near side of the cube and readable
    const [flipX, setFlipX] = useState(false) // Viewed from behind
    const [flipY, setFlipY] = useState(false) // Viewed from the other side
    const [flipDown, setFlipDown] = useState(false) // Viewed from below
    useFrame(({ camera }) => {
        const { x: rotX, z: rotZ } = camera.rotation
        setFlipX(Math.abs(rotZ) > Math.PI / 2)
        setFlipY(rotZ > 0 ? rotX < 0 : rotX > 0)
        setFlipDown(rotX > 0 || camera.position.y <= 0)
    })

    const isPC = plotType == 'point-cloud'
    const halfY = shape.y / shape.x
    const halfZ = isPC
        ? dataShape[0] / dataShape[2] * timeScale
        : Math.max(shape.z / shape.x, 1)

    const axes: AxisData[] = [
        { dim: { ...dims.x, values: x }, half: 1, range: xRange },
        { dim: { ...dims.y, values: y }, half: halfY, range: yRange },
        { dim: { ...dims.z, values: z }, half: halfZ, range: zRange, indexShift: Math.floor(z.length * animProg) },
    ]
    const [width, height, depth] = displayAxes.map(axis => toDisplay(axes, axis))
    const [widthKey, heightKey, depthKey] = displayAxes.map(axis => axis.source) // Tick settings follow the dimension

    const bottom = height.range[0] * height.half
    const left = width.range[0] * width.half - EDGE_GAP
    const right = width.range[1] * width.half + EDGE_GAP
    const nearZ = flipX ? depth.range[0] * depth.half - EDGE_GAP : depth.range[1] * depth.half + EDGE_GAP
    const tilt = flipDown ? 0 : -Math.PI / 2 // Lay flat, or hang down when seen from below
    const yaw = flipX ? Math.PI : 0

    return (
        <group scale={isPC ? dataShape[2] / PC_GLOBAL_SCALE_DIVISOR : 1}>
            <Axis
                key={widthKey} {...width} flip={flipX}
                position={[0, bottom, nearZ]}
                rotation={[tilt, yaw, 0, 'YXZ']}
            />
            <Axis
                key={depthKey} {...depth} flip={flipY}
                position={[flipY ? right : left, bottom, 0]}
                rotation={[tilt, flipY ? Math.PI / 2 : -Math.PI / 2, 0, 'YXZ']}
            />
            <Axis
                key={heightKey} {...height} vertical flip={flipX !== flipY}
                position={[flipY ? left : right, 0, nearZ]}
                rotation={[0, yaw, 0]}
            />
        </group>
    )
}

const FlatAxis = () => {
    const originallyFlat = useGlobalStore(s => s.axisDimArrays.length == 2)
    const { analysisMode, analysisDim } = useAnalysisStore(useShallow(s => ({ analysisMode: s.analysisMode, analysisDim: s.analysisDim })))
    const [xAxis, yAxis, zAxis] = usePlotTransform()
    const { x, y, z } = useDims()

    const reduced = analysisMode && !originallyFlat
    const dims = [z, y, x].filter((_, idx) => !reduced || idx != analysisDim)
    const swap = reduced && analysisDim == 2 // Analysis along the horizontal dimension swaps width and height
    const [yDim, xDim] = swap ? dims.slice(-2).reverse() : dims.slice(-2)

    const ratio = yDim.values.length / xDim.values.length
    const axes: AxisData[] = [
        { dim: xDim, half: swap ? 1 / ratio : 1 },
        { dim: yDim, half: swap ? 1 : ratio },
    ]
    // Lay the axes in the plane of the plot, which depends on the displayed axis its depth lies along
    const plane: { right: DisplayAxis, up: DisplayAxis, rotation: [number, number, number] } =
        xAxis.source === 2 ? { right: zAxis, up: yAxis, rotation: [0, -Math.PI / 2, 0] } // Upright, read from the left
        : yAxis.source === 2 ? { right: xAxis, up: flipAxis(zAxis), rotation: [-Math.PI / 2, 0, 0] } // Lying down, read from above
        : { right: xAxis, up: yAxis, rotation: [0, 0, 0] }
    const width = toDisplay(axes, plane.right)
    const height = toDisplay(axes, plane.up)

    return (
        <group rotation={plane.rotation}>
            <Axis key={plane.right.source} {...width} position={[0, -height.half - EDGE_GAP, 0]} />
            <Axis key={plane.up.source} {...height} vertical flip position={[-width.half - EDGE_GAP, 0, 0]} />
        </group>
    )
}

export const AxisLines = ({ show }: { show: boolean }) => {
    const [axisText, setAxisText] = useState<AxisText>({}) // Kept here so titles survive plot switches and refetches
    const axisTextContext = useMemo(() => ({ axisText, setAxisText }), [axisText])
    const isFlat = useGlobalStore(s => s.isFlat)
    const plotType = usePlotStore(s => s.plotType)
    const hideAxis = useImageExportStore(s => s.hideAxis)

    const useFlat = isFlat || plotType == 'flat'
    const visible = !hideAxis && (useFlat ? plotType == 'flat' : plotType != 'sphere')
    return (
        <AxisTextContext.Provider value={axisTextContext}>
            <group visible={visible}>
                {show && (useFlat ? <FlatAxis /> : <CubeAxis />)}
            </group>
        </AxisTextContext.Provider>
    )
}
