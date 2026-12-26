import React from 'react'

const STEPS: Record<string, number> = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 15, PageDown: -15}

// Circular slider in degrees, from -180 to 180. 0 is at the bottom and 90 at the right
export const DialSlider = ({label, value, onChange, className, children} : {
    label: string,
    value: number,
    onChange: (val: number) => void,
    className?: string,
    children?: React.ReactNode, // Shown in the center
}) => {
    const rad = value * Math.PI / 180
    const setFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
        const box = e.currentTarget.getBoundingClientRect()
        const dx = e.clientX - (box.left + box.width / 2)
        const dy = e.clientY - (box.top + box.height / 2)
        onChange(Math.round(Math.atan2(dx, dy) * 180 / Math.PI))
    }
    return (
        <div
            role='slider'
            tabIndex={0}
            aria-label={label}
            aria-valuemin={-180}
            aria-valuemax={180}
            aria-valuenow={value}
            className={`group relative flex items-center justify-center rounded-full border-6 border-muted touch-none select-none cursor-pointer outline-hidden ${className ?? ''}`}
            onPointerDown={e => {
                e.currentTarget.setPointerCapture(e.pointerId)
                setFromPointer(e)
            }}
            onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setFromPointer(e) }}
            onKeyDown={e => {
                const step = STEPS[e.key]
                if (!step) return
                e.preventDefault()
                const next = value + step
                onChange(next > 180 ? next - 360 : next < -180 ? next + 360 : next)
            }}
        >
            {children}
            {/* -inset-[3px] puts the thumb's path on the middle of the 6px ring */}
            <div className='absolute -inset-[3px] pointer-events-none'>
                <div
                    className='absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary bg-white shadow-sm ring-ring/50 transition-[box-shadow] group-hover:ring-4 group-focus-visible:ring-4'
                    style={{left: `${50 + 50 * Math.sin(rad)}%`, top: `${50 + 50 * Math.cos(rad)}%`}}
                />
            </div>
        </div>
    )
}
