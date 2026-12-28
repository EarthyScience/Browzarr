import React, { useCallback } from 'react'
import "../layout/css/AxisBars.css"
import { usePlotStore } from '@/stores/PlotStore'
import { useShallow } from 'zustand/shallow'
import * as THREE from 'three'

export const AxisBars = () => {
    const {setCameraPosition} = usePlotStore(useShallow(s => s))
    const alignToAxis = useCallback((e: React.MouseEvent, axis: 0 | 1 | 2) =>{
        e.preventDefault()
        const pos = [0,0,0]
        pos[axis] = -5
        setCameraPosition(new THREE.Vector3(...pos))
    }, [setCameraPosition])

    return (
        <div className="axis-panel">
            <div className="origin"/>

            <div className="axis axis-x"
                onClick={()=>setCameraPosition(new THREE.Vector3(5, 0, 0))}
                onContextMenu={e => alignToAxis(e, 0)}
            >
                <div className="shaft"/>
                <div className="arrow"/>
                <span className="axis-label">X</span>
            </div>

            <div className="axis axis-y"
                onClick={()=>setCameraPosition(new THREE.Vector3(0, 5, 0))}
                onContextMenu={e => alignToAxis(e, 1)}
            >
                <div className="shaft"/>
                <div className="arrow"/>
                <span className="axis-label">Y</span>
            </div>

            <div className="axis axis-z"
                onClick={()=>setCameraPosition(new THREE.Vector3(0, 0, 5))}
                onContextMenu={e => alignToAxis(e, 2)}
            >
                <div className="shaft"/>
                <div className="arrow"/>
                <span className="axis-label">Z</span>
            </div>
</div>
  )
}


