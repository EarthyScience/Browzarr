import React, { useCallback, useRef, useState } from 'react'
import {ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger} from "@/components/ui/context-menu";
import {TbKeyframeFilled} from "react-icons/tb";
import { useImageExportStore } from '@/stores/ImageExportStore';
import { SetKeyFrame } from './KeyFrames';
import { formatKeyFrameValue, KeyFrameValueEditor, KeyFrameValue } from './KeyFrameValue';
import { useShallow } from 'zustand/shallow';

const INSET = 16;
interface MarkerProps {
    frame: number;
    frames: number;
    propName?: string;
    keyProp?: string;
}

interface KeyFrameMarkerProps extends MarkerProps{
    currentFrame: number;
}




export const pointerToFrame = (clientX: number, rect: Pick<DOMRect, 'left' | 'width'>, frames: number): number => {
    const t = (clientX - rect.left - INSET) / Math.max(rect.width - INSET * 2, 1)
    return Math.round(1 + Math.min(Math.max(t, 0), 1) * (frames - 1))
}

export const KeyFrameMarker = ({ frame, frames, currentFrame }: KeyFrameMarkerProps) => {
    const setCurrentFrame = useImageExportStore(state => state.setCurrentFrame);
    const removeKeyFrame = useImageExportStore(state => state.removeKeyFrame);
    const addKeyFrame = useImageExportStore(state => state.addKeyFrame);
    const moveToFrame = (newFrame: number): void => {
        const state = useImageExportStore.getState().keyFrames?.get(frame);
        if (!state || frame === newFrame) return;
        removeKeyFrame(frame);
        addKeyFrame(newFrame, state); // Overwrites any keyframe already at currentFrame
    };
    const [dragFrame, setDragFrame] = useState<number | null>(null)
    const percent = (((dragFrame ?? frame) - 1 )/(frames - 1)) * 100
    const lastFrame = useRef(frame)
    const frameFromMove = useCallback((e: React.PointerEvent<SVGSVGElement>)=>{
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return 
        const track = (e.currentTarget as Element).closest('[kf-main-track]')
        if (!track) return
        const frame = pointerToFrame(e.clientX, track.getBoundingClientRect(), frames)
        if (frame == lastFrame.current) return;
        setDragFrame(frame)
        lastFrame.current = frame;
    },[frames])

    const selected = frame === currentFrame;
    const thumbRadius = (8 + 8) //Thumbradius plus padding
    return (
        <ContextMenu>
            <ContextMenuTrigger>
                <TbKeyframeFilled
                    className={`kf-marker ${selected ? 'kf-marker-selected' : ''}`}
                    key={frame}
                    style={{
                        position: "absolute",
                        left: `calc(${percent}% + ${thumbRadius}px - ${thumbRadius * 2 * percent / 100}px)`,
                        top:0,
                        transform:`translate(-50%, -50%) scale(${selected ? 1.33 : 1})`,
                        zIndex: 0, 
                        cursor:"pointer",
                        visibility:percent <= 100 ? "visible" : "hidden"
                    }}
                    color='orangered'
                    size={18}
                    onClick={()=>setCurrentFrame(frame)}
                    onPointerDown={(e)=> {
                        if (e.button !== 0) return // Leave right-click to the context menu
                        e.currentTarget.setPointerCapture(e.pointerId)
                    }}
                    onPointerUp={(e)=> {
                        e.currentTarget.releasePointerCapture(e.pointerId);
                        moveToFrame(lastFrame.current);
                        setDragFrame(null);
                    }}
                    onPointerCancel={(e)=>{ 
                        e.currentTarget.releasePointerCapture(e.pointerId);
                        lastFrame.current = frame;
                        setDragFrame(null);
                    }}
                    onPointerMove={frameFromMove}
                />
            </ContextMenuTrigger>
            <ContextMenuContent>
                <ContextMenuItem onClick={() => SetKeyFrame(frame)}>
                    Update with current scene
                </ContextMenuItem>
                <ContextMenuItem
                    disabled={selected}
                    onClick={()=>moveToFrame(currentFrame)}
                >
                    Move to current frame ({currentFrame})
                </ContextMenuItem>
                <ContextMenuItem
                    variant="destructive"
                    onClick={() => removeKeyFrame(frame)}
                >Delete</ContextMenuItem>
            </ContextMenuContent>
        </ContextMenu>
    )
}

export const SubKeyframeMarker = ({ frame, frames, keyProp, propName }: MarkerProps) => {
    const {keyFrames, addKeyFrame, setCurrentFrame} = useImageExportStore(useShallow( s => ({
        keyFrames: s.keyFrames, addKeyFrame: s.addKeyFrame, setCurrentFrame: s.setCurrentFrame

    })))
    const percent = ((frame - 1 )/(frames - 1)) * 100; 
    const thumbRadius = (8 + 8) //Thumbradius plus padding
    if (!keyProp || !keyFrames ) return 
    const [keyFrameType, attribute] = keyProp.split(':')
    const isTime = keyFrameType === 'time' // time is stored as a bare number, not a group
    const value = isTime ? keyFrames.get(frame)?.time : keyFrames.get(frame)?.[keyFrameType]?.[attribute]
    const updateValue = (v: KeyFrameValue) => {
        const kf = keyFrames.get(frame)
        if (!kf) return
        addKeyFrame(frame, isTime ? { ...kf, time: v } : { ...kf, [keyFrameType]: { ...kf[keyFrameType], [attribute]: v } })
    }

    return (
         <ContextMenu>
            <ContextMenuTrigger>
                <TbKeyframeFilled
                    className={`kf-marker`}
                    key={frame}
                    style={{
                        position: "absolute",
                        left: `calc(${percent}% + ${thumbRadius}px - ${thumbRadius * 2 * percent / 100}px)`,
                        top:0,
                        transform:`translate(-50%, -50%)`,
                        zIndex: 0, 
                        cursor:"pointer",
                        visibility:percent <= 100 ? "visible" : "hidden"
                    }}
                    color='orangered'
                    size={18}
                />
            </ContextMenuTrigger>
            <ContextMenuContent>
                <ContextMenuLabel className='text-[var(--muted-foreground)]'>{propName}</ContextMenuLabel>
                <ContextMenuLabel>Value: {formatKeyFrameValue(value)}</ContextMenuLabel>
                {value !== undefined && (
                    <div className="px-2 py-1">
                        <KeyFrameValueEditor value={value} onChange={updateValue} />
                    </div>
                )}
                <ContextMenuSeparator />
                <ContextMenuItem onClick={() => SetKeyFrame(frame)}>
                    Update with current scene
                </ContextMenuItem>
            </ContextMenuContent>
        </ContextMenu>
    )
}