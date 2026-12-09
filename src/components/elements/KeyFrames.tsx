"use client";
import React, {useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ButtonGroup } from "@/components/ui/button-group"
import { useImageExportStore } from '@/stores/ImageExportStore';
import { usePlotStore } from '@/stores/PlotStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { getTimeProgress, getChangedStates } from '@/lib/keyFrames';
import { useShallow } from 'zustand/shallow'
import { Slider } from '@/components/ui/slider'
import '../layout/css/KeyFrames.css'
import { Input } from '@/components/ui/input';
import { IoCloseCircleSharp } from "react-icons/io5";
import { FaPlusCircle, FaArrowAltCircleUp  } from "react-icons/fa";
import { MdDeleteForever } from "react-icons/md";
import { FaPlay, FaPause, FaStepBackward, FaStepForward } from "react-icons/fa";
import { TbKeyframeFilled } from "react-icons/tb";
import { TbKeyframesFilled } from "react-icons/tb";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner"
import { QuickTip } from '../widgets/QuickTip';
import { KeyFramesHelper } from './KeyFramesHelper';
import { BsBoxArrowUp } from 'react-icons/bs';
import { IoMdArrowDropright } from "react-icons/io";
import { KeyFrameMarker } from './KeyFrameMarker';
import KeyFrameTracks from './KeyFrameTracks';
const NON_VISUAL_KEYS = new Set<string>([
    "plotType", "selectTS", "animate", "resetAnim", "animProg", "resetCamera",
    "originalExtent", "lonResolution", "latResolution", "colorIdx",
    "maxTextureSize", "max3DTextureSize", "zSlice", "ySlice", "xSlice",
    "fillValue", "coarsen", "kernel", "is360Deg", "maskTexture", "borderTexture",
    "cameraPosition", "camera", "nativeCRS", "destCRS", "overRideCamera", "preProject",
])

export const SetKeyFrame = (frame: number) =>{
    const {addKeyFrame} = useImageExportStore.getState()
    const currentVizState = usePlotStore.getState()
    const keyState = Object.fromEntries(
        Object.entries(currentVizState).filter(
            ([key, value]) => typeof value !== "function" && !NON_VISUAL_KEYS.has(key)
        )
    )
    const currentCamState = useImageExportStore.getState().cameraRef?.current?.clone()
    const cameraState = {
        position: currentCamState?.position,
        rotation:currentCamState?.rotation,
    }
    const thisState = {
        visual : keyState,
        camera: cameraState,
        time: usePlotStore.getState().animProg
    }
    addKeyFrame(frame, thisState)
}

export const KeyFrames = () => {
    const {animProg, setAnimProg} = usePlotStore(useShallow(s => s))
    const [showHelper, setShowHelper] = useState(false)
    const [showTracks, setShowTracks] = useState(false)
    const {keyFrames, frames, useTime, frameRate, timeRate, orbit, currentFrame, previewKeyFrames, 
        setCurrentFrame, setFrames, setChangedStates} = useImageExportStore(
        useShallow(s => s))
    const timeRatio = timeRate/frameRate
    const keyFrameList = keyFrames ? Array.from(keyFrames.keys()).sort((a, b) => a - b) : null;
    const originalAnimProg = useRef<number | null>(null)
    const [MdLg, setMdLg] = useState<"md" | "lg">("md");
    const offScreen = useMemo(()=> keyFrames && keyFrames.keys().some(n => n > frames), [keyFrames, frames])
    const updateKey = useMemo(()=> keyFrames && keyFrames.keys().some(n => n === currentFrame), [keyFrames, currentFrame])
	useEffect(()=>{ // Clear KeyFrames if it is empty. 
		if (keyFrameList && keyFrameList.length == 0){
			useImageExportStore.setState({keyFrames: undefined})
		}
	},[keyFrameList])

    useEffect(()=>{
        originalAnimProg.current = animProg;
        return ()=>{
            if (originalAnimProg.current !== null){
                setAnimProg(originalAnimProg.current) // Reset animProg when done monkeying with values
            }
        }
    },[])

    useEffect(() => {
        const handleResize = () => {
            setMdLg(window.innerWidth < 768 ? "md" : "lg");
        };
        handleResize();
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    const states = useMemo(() => {
        const changedStates = getChangedStates(keyFrames) 
        setChangedStates(changedStates)
        return changedStates
    }, [keyFrames])

    {/* Information */}
    useEffect(() => {
        if (orbit) {
            toast.warning("Warning!", {
                description: "Camera Motion overwritten by Orbit!",
                action: {
                    label: "close",
                    onClick: () => null,
                },
            });
        }
        if (useTime) {
            toast.warning("Warning!", {
                description: "Time changes overwritten by Animate Time!",
                action: {
                    label: "close",
                    onClick: () => null,
                },
            });
        }
    }, [orbit, useTime]);

  useEffect(() => {
    if ((orbit || useTime) && !keyFrames) {
      toast.warning("Warning!", {
        description: "Keyframe required to preview orbit!",
        action: {
          label: "close",
          onClick: () => null,
        },
      });
    }
  }, [orbit, useTime, keyFrames]);

    const goToFrame = (v: number) => {
        setCurrentFrame(v)
        if (useTime && originalAnimProg.current){
            const {dataShape} = useGlobalStore.getState()
            const {loopTime} = useImageExportStore.getState()
            setAnimProg(getTimeProgress(v, originalAnimProg.current, timeRatio, dataShape[dataShape.length-3], loopTime))
        }
    }
    const prevKey = keyFrameList?.filter(k => k < currentFrame).at(-1)
    const nextKey = keyFrameList?.find(k => k > currentFrame)

  return (
   <Card className='keyframes-container'>
    <QuickTip message='Close Keyframe Editor'>
        <IoCloseCircleSharp 
			style={{
				position:'absolute',
				top:'10px',
				left:'10px',
				cursor:'pointer'
			}}
			size={20}
			onClick={()=>useImageExportStore.getState().setKeyFrameEditor(false)}
		/>
    </QuickTip>
      <CardContent className='flex flex-col gap-1 w-full h-full px-1 py-1'>
        <div className='flex flex-wrap justify-center gap-1 ml-6 mr-0 md:ml-8 md:mr-4'>
            <Button
                variant='outline'
                onClick={()=>setShowHelper(true)}
            >
                <BsBoxArrowUp />
                { MdLg === "lg" ? 'Guide' : '?'}
            </Button>
			{/* Buttons */}
			<ButtonGroup>
				<QuickTip message={updateKey ? 'Update Keyframe' : 'Add new Keyframe'} side='top'>
                    <Button 
                        className='cursor-pointer'
                        size="sm"
                        variant="outline"
                        onClick={()=>{SetKeyFrame(currentFrame)}}
                    > 
                        {updateKey ? <FaArrowAltCircleUp/> : <FaPlusCircle /> }
                        { MdLg === "lg" ? 'Keyframe' : <TbKeyframeFilled/>}
                    </Button>
                </QuickTip>
                <QuickTip message='Clear all Keyframes' side='top'>
                    <Button 
                            disabled={!keyFrameList}
                            className='cursor-pointer'
                            size="sm"
                            variant="outline"
                            onClick={()=>{useImageExportStore.setState({keyFrames: undefined})}}
                        >
                            <MdDeleteForever className='size-6'/> { MdLg === "lg" ? 'Keyframes' : <TbKeyframesFilled/>}
                        </Button>
                </QuickTip>
            </ButtonGroup>
            <ButtonGroup>
                <QuickTip message='Previous keyframe' side='top'>
                    <Button
                        disabled={!prevKey}
                        className='cursor-pointer'
                        size="sm"
                        variant="outline"
                        onClick={()=>{prevKey && goToFrame(prevKey)}}
                    >
                        <FaStepBackward />
                    </Button>
                </QuickTip>
                <QuickTip message={previewKeyFrames ? 'Pause' : 'Play animation'} side='top'>
                    <Button
                        disabled={!keyFrameList}
                        className='cursor-pointer'
                        size="sm"
                        variant="outline"
                        onClick={()=>{useImageExportStore.getState().PreviewKeyFrames()}}
                    >
                        {previewKeyFrames ? <FaPause /> : <FaPlay />}
                    </Button>
                </QuickTip>
                <QuickTip message='Next keyframe' side='top'>
                    <Button
                        disabled={!nextKey}
                        className='cursor-pointer'
                        size="sm"
                        variant="outline"
                        onClick={()=>{nextKey && goToFrame(nextKey)}}
                    >
                        <FaStepForward />
                    </Button>
                </QuickTip>
			</ButtonGroup>
			{/* Frame Information */}
            <ButtonGroup >
                <QuickTip message='Set number of frames in animation (defaults to number of timesteps)' side='top'>
                    <Button size="sm" variant="decorator">
                        Frames
                    </Button>
                </QuickTip>
                <Input className='w-[60px] h-[32px] no-spinner' id="frames" step={1} value={frames} 
                    onChange={e => parseInt(e.target.value) && setFrames(Math.max(parseInt(e.target.value),2))} 
                />
            </ButtonGroup>
            <ButtonGroup >
                <QuickTip message='Curent Frame' side='top'>
                    <Button size="sm" variant="decorator">
                        Frame
                    </Button>
                </QuickTip>
                <Input value={currentFrame} type='number' 
                    className='w-[60px] h-[32px] no-spinner'
                    min={1} 
                    step={1} 
                    onChange={e =>parseInt(e.target.value) ? setCurrentFrame(Math.max(parseInt(e.target.value), 1)) : setCurrentFrame(1)}
                />
            </ButtonGroup>
            {/* <KeyFrameInfo keyframe={currentFrame} keyframesMap={keyFrames} /> */}
		</div>
        <div className='kf-grid'>
        <button type='button' className='kf-group-header' onClick={() => setShowTracks(!showTracks)}>
            {showTracks ? '▾' : '▸'} Tracks
        </button>
        <div kf-main-track="" className="kf-main-track relative w-full my-2 px-2 drop-shadow-[0_0_4px_var(--notice-shadow)] rounded-lg">
            {keyFrameList?.map((frame) => (
                <KeyFrameMarker key={frame} frame={frame} frames={frames} currentFrame={currentFrame} />
            ))}
            <Slider
                value={[currentFrame]}
                min={1}
                max={frames}
                step={1}
                className='flex-1 my-2'
                onValueChange={(vals: number[]) => {
                const v = Array.isArray(vals) ? vals[0] : 0
                goToFrame(v)
                }}
            />
            {offScreen && <KeyframeOffscreen />}
		</div>
        </div>
        {showTracks && keyFrameList && <KeyFrameTracks changedStates={states} frameCount={frames} keyFrameList={keyFrameList} />}
    </CardContent>
    <KeyFramesHelper open={showHelper} onOpenChange={setShowHelper}/>
    </Card>
  )
}

const KeyframeOffscreen = () => 
    <QuickTip message='Keyframes outside frame range' side='top'>
        <div style={{
            position: "absolute",
            right:'0%',
            bottom:'100%',
            display:'flex',
            alignItems:'center'
        }}>
            <TbKeyframeFilled color='orangered' size={18}/>
            <IoMdArrowDropright size={20}/>
        </div>
    </QuickTip>
    
