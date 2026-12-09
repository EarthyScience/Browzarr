import React, { useEffect, useState } from 'react'
import * as THREE from 'three'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'

export type KeyFrameValue = number | boolean | THREE.Vector3 | THREE.Euler

const isVector3 = (v: any): v is THREE.Vector3 => !!v?.isVector3
const isEuler = (v: any): v is THREE.Euler => !!v?.isEuler

export const formatKeyFrameValue = (value: unknown): string => {
    if (typeof value === 'number') return value.toFixed(3)
    if (typeof value === 'boolean') return value ? 'true' : 'false'
    if (isVector3(value)) return `(${value.x.toFixed(2)}, ${value.y.toFixed(2)}, ${value.z.toFixed(2)})`
    if (isEuler(value)) {
        const d = THREE.MathUtils.radToDeg
        return `(${d(value.x).toFixed(1)}°, ${d(value.y).toFixed(1)}°, ${d(value.z).toFixed(1)}°)`
    }
    return String(value)
}

const NumberField = ({ value, onCommit, label }: { value: number; onCommit: (v: number) => void; label?: string }) => {
    const [text, setText] = useState(String(value))
    useEffect(() => setText(String(Number(value.toFixed(4)))), [value])
    const commit = () => {
        const n = parseFloat(text)
        if (Number.isFinite(n) && n !== value) onCommit(n)
        else setText(String(Number(value.toFixed(4))))
    }
    return (
        <label className="flex items-center gap-1 text-xs">
            {label && <span className="text-muted-foreground">{label}</span>}
            <Input
                type="number"
                className="h-7 w-20 px-1 text-xs"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => { if (e.key === 'Enter') commit() }}
            />
        </label>
    )
}

interface EditorProps {
    value: KeyFrameValue
    onChange: (value: KeyFrameValue) => void
}

export const KeyFrameValueEditor = ({ value, onChange }: EditorProps) => {
    let content: React.ReactNode = null
    if (typeof value === 'boolean') {
        content = <Switch checked={value} onCheckedChange={(c) => onChange(!!c)} />
    } else if (typeof value === 'number') {
        content = <NumberField value={value} onCommit={onChange} />
    } else if (isVector3(value) || isEuler(value)) {
        const euler = isEuler(value)
        const toUi = (n: number) => (euler ? THREE.MathUtils.radToDeg(n) : n)
        const fromUi = (n: number) => (euler ? THREE.MathUtils.degToRad(n) : n)
        content = (
            <div className="flex gap-1">
                {(['x', 'y', 'z'] as const).map((axis) => (
                    <NumberField
                        key={axis}
                        label={axis}
                        value={toUi(value[axis])}
                        onCommit={(n) => {
                            const next = value.clone()
                            next[axis] = fromUi(n)
                            onChange(next)
                        }}
                    />
                ))}
            </div>
        )
    }
    return <div onKeyDown={(e) => e.stopPropagation()}>{content}</div>
}
