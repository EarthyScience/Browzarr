import React from 'react'
import { KeyFrameMarker, SubKeyframeMarker } from './KeyFrameMarker';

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

    const markerTrack = (keyGroup:string, keyList:string[]) => keyList.map(prop => (
        <div key={prop} className='kf-grid'>
            <span className='kf-track-label truncate'>{prop}</span>
            <div className='kf-lane'>
                <div className='kf-lane-line' />
                <div className='absolute inset-x-0 top-1/2'>
                    {keyFrameList.map(frame => (
                        <SubKeyframeMarker key={frame} frame={frame} frames={frameCount} keyProp={`${keyGroup}:${prop}`} />
                    ))}
                </div>
            </div>
        </div>
    ))
    return (
        <div>
            {markerTrack("camera", camera)}
            {markerTrack("visual", visual)}
        </div>
    )
}


export default KeyFrameTracks