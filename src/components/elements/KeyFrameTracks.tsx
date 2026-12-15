import React from 'react'
import { SubKeyframeMarker } from './KeyFrameMarker';

interface TrackProps{
    changedStates: {
        visual: string[],
        camera: string[],
        time: string[]
    };
    keyFrameList: number[];
    frameCount: number;
}

// Keyframe properties whose names don't read well when just split from camelCase
const specialCases: Record<string, string> = {
    cOffset: "Color Offset",
    cScale: "Color Scale",
    vTransferRange: "Value Transfer Range",
    vTransferScale: "Value Transfer Scale",
    nanTransparency: "NaN Transparency",
    nanColor: "NaN Color",
    revTransparency: "Reverse Transparency",
    interpPixels: "Interpolate Pixels",
    useOrtho: "Orthographic Camera",
    lonExtent: "Longitude Extent",
    latExtent: "Latitude Extent",
    xRange: "X Range",
    yRange: "Y Range",
    zRange: "Z Range",
}

function capitalizeFirstLetter(val: string) {
    return String(val).charAt(0).toUpperCase() + String(val).slice(1);
}

function parseProperty(prop: string) {
    if (Object.keys(specialCases).includes(prop)){
        return specialCases[prop]
    } else return capitalizeFirstLetter(prop)
}

const KeyFrameTracks = ({changedStates, keyFrameList, frameCount}: TrackProps) => {
    const {camera, visual, time} = changedStates;

    const markerTrack = (keyGroup:string, keyList:string[]) => keyList.map(prop => (
        <div key={prop} className='kf-grid'>
            <span className='kf-track-label truncate'>{parseProperty(prop)}</span>
            <div className='kf-lane'>
                <div className='kf-lane-line' />
                <div className='absolute inset-x-0 top-1/2'>
                    {keyFrameList.map(frame => (
                        <SubKeyframeMarker key={frame} frame={frame} frames={frameCount} keyProp={`${keyGroup}:${prop}`} propName={parseProperty(prop)} />
                    ))}
                </div>
            </div>
        </div>
    ))
    return (
        <div>
            {markerTrack("time", time)}
            {markerTrack("camera", camera)}
            {markerTrack("visual", visual)}
        </div>
    )
}


export default KeyFrameTracks