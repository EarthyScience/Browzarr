import React from 'react'
import { KeyFrameMarker } from './KeyFrameMarker';

interface TrackProps{
    changedStates: {
        visual: string[],
        camera: string[]
    };
    show: boolean;
    keyFrameList: number[];
    frameCount: number;
    
}

const KeyFrameTracks = ({changedStates, show, keyFrameList, frameCount}: TrackProps) => {
    const {camera, visual} = changedStates;
    return (
    <div className='relative grid'>
        {
            camera.map((state,idx) => (
                keyFrameList.map(keyframe => (
                    <div>
                        {/* HR with black color */}
                        <hr className='absolute top-0 left-0 w-full h-[1px] bg-black' />
                        <KeyFrameMarker key={`${idx}-${keyframe}`} frame={keyframe} frames={frameCount} currentFrame={-1} />
                    </div>
                ))
            ))
        }
    </div>
    )
}

export default KeyFrameTracks