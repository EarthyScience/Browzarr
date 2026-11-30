import React from 'react'
import { KeyFrameMarker } from './KeyFrameMarker';

interface TrackProps{
    changedStates: {
        visual: string[],
        camera: string[]
    };
    keyFrameList: number[];
    frameCount: number;
}

const KeyFrameTracks = ({changedStates, keyFrameList, frameCount}: TrackProps) => {
    const {camera, visual} = changedStates;
    return (
        <div>
            {[...camera, ...visual].map(prop => (
                <div key={prop} className='kf-grid'>
                    <span className='kf-track-label truncate'>{prop}</span>
                    <div className='kf-lane'>
                        <div className='kf-lane-line' />
                        <div className='absolute inset-x-0 top-1/2'>
                            {keyFrameList.map(frame => (
                                <KeyFrameMarker key={frame} frame={frame} frames={frameCount} currentFrame={-1} />
                            ))}
                        </div>
                    </div>
                </div>
            ))}
        </div>
    )
}

export default KeyFrameTracks