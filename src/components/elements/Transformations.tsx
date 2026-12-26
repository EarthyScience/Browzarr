import React, { useState } from 'react'
import { Button } from '../ui';
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { FaArrowRotateRight } from 'react-icons/fa6';
import { IoMdSwap } from 'react-icons/io';
import { usePlotTransformStore } from '@/stores/PlotTransformStore';
import { useShallow } from 'zustand/shallow';
import { Mirror } from '../widgets/Icons';
import { ChevronLeft } from 'lucide-react';
import { useIsMobile, usePlotTransform } from '@/hooks';
import { IDENTITY_ORIENTATION, mirror, quarterTurn } from '@/lib/plotTransform';
import { usePlotStore } from '@/stores/PlotStore';

// The icons animate with each click. They don't describe the orientation
const NO_TURNS = { x: 0, z: 0 }
const NO_FLIPS = [false, false, false]

export const Transformations = () => {
    const {showTransformAxis, setOrientation, setShowTransformAxis, resetTransforms} = usePlotTransformStore(useShallow(s => s))
    const orientation = usePlotTransform() // What is on screen, so each click builds on what the user sees
    const hasDepth = usePlotStore(s => s.plotType !== 'flat' || s.displaceFaces)
    const [showTransform, setShowTransform] = useState(false)
    const [rotDir, setRotDir] = useState(1)
    const [iconTurns, setIconTurns] = useState(NO_TURNS)
    const [iconFlips, setIconFlips] = useState(NO_FLIPS)
    const canMirror = (axis: 0 | 1 | 2) => hasDepth || orientation[axis].source !== 2; // Mirroring a plane along its depth does nothing
    const canReset = orientation.some(({source, reversed}, i) =>
        source !== IDENTITY_ORIENTATION[i].source || (reversed && (hasDepth || source !== 2)));
    const mirrors = ([
        { label: 'X', axis: 0, className: '' },
        { label: 'Y', axis: 1, className: 'rotate-90' },
        { label: 'Z', axis: 2, className: 'rotate-45' },
    ] as const).filter(({axis}) => canMirror(axis))
    function RotateX(){
        setOrientation(rotDir > 0 ? quarterTurn(orientation, 1, 2) : quarterTurn(orientation, 2, 1));
        setIconTurns({...iconTurns, x: iconTurns.x + rotDir});
    }
    function RotateZ(){ // Clockwise from the front, like its icon
        setOrientation(rotDir > 0 ? quarterTurn(orientation, 1, 0) : quarterTurn(orientation, 0, 1));
        setIconTurns({...iconTurns, z: iconTurns.z + rotDir});
    }
    function MirrorAxis(axis: 0 | 1 | 2){
        setOrientation(mirror(orientation, axis));
        setIconFlips(iconFlips.map((flipped, i) => i === axis ? !flipped : flipped));
    }
    function ResetTransforms(){
        resetTransforms();
        setRotDir(1);
        setIconTurns(NO_TURNS);
        setIconFlips(NO_FLIPS);
    }
    const isMobile = useIsMobile();
    const popoverSide = isMobile ? "top" : "left";
    return (
        <Popover open={showTransform} onOpenChange={setShowTransform}>
            <PopoverTrigger asChild>
                <div className='flex items-center justify-between mb-2'>
                <ChevronLeft className={`h-4 w-4 transition-transform duration-200 ${
                    showTransform ? '' : 'rotate-180'} z-5`} />
                <Button
                    variant='secondary'
                    className="flex items-center flex-grow justify-center gap-2 p-1 h-auto border-solid border-gray border-[1px]"
                >
                    Transformation
                </Button>
                </div>
            </PopoverTrigger>
            <PopoverContent side={popoverSide}>
                 <div className='grid grid-cols-2 gap-4 place-items-center'>
                    {/* Buttons */}
                        <div className='col-span-2 flex space-around items-center'>
                        <Button
                            variant='outline'
                            onClick={()=>setShowTransformAxis(!showTransformAxis)}
                        >
                            {showTransformAxis ? 'Hide' : 'Show'} Axis
                        </Button>
                        {canReset && <Button
                            variant='outline'
                            onClick={ResetTransforms}
                        >
                            Reset
                        </Button>}
                        </div>
                        {/* Rotations */}
                        <div className='col-span-2'>
                        <b>Rotation</b>
                        </div>
                        <div
                        className='col-span-2 grid grid-cols-3 w-full place-items-center'
                        >
                        <div className='flex flex-col items-center gap-1'>
                        <button
                            style={{
                            position:'relative',
                            }}
                            className='cursor-pointer'
                            aria-label='Rotate X'
                            onClick={RotateX}
                        >
                            <div 
                            style={{
                                position:'absolute',
                                top:'50%',
                                left:0,
                                width:'200%',
                                transform:'translateX(-25%)',
                                borderTop:'2px solid red',
                                borderBottom:'2px solid red',
                            }}
                            />
                            <FaArrowRotateRight 
                            size={30}
                            style={{
                                transition:'0.2s',
                                rotate:`${iconTurns.x*90}deg`,
                                scale:`${rotDir} 1`
                            }}
                            />
                        </button>
                        <span className='text-xs'>X</span>
                        </div>
                        <button
                            className='cursor-pointer transition-transform duration-150 active:scale-[0.85]'
                            onClick={()=>setRotDir(rotDir*-1)}
                        >
                            <IoMdSwap size={25}/>
                        </button>
                        <div className='flex flex-col items-center gap-1'>
                        <button
                            style={{
                            position:'relative',
                            }}
                            className='cursor-pointer'
                            aria-label='Rotate Z'
                            onClick={RotateZ}
                        >
                            <div 
                            style={{
                                position:'absolute',
                                top:'50%',
                                left:'50%',
                                transform:'translate(-50%,-50%)',
                                borderRadius:'4px',
                                border: '4px solid red',
                            }}
                            />
                            <FaArrowRotateRight 
                            size={30}
                            style={{
                                transition:'0.2s',
                                rotate:`${iconTurns.z*90}deg`,
                                scale:`${rotDir} 1`
                            }}
                            />
                        </button>
                        <span className='text-xs'>Z</span>
                        </div>
                        </div>
                        
                        {/* Mirror */}
                        <div className='col-span-2'>
                        <b>Mirror</b>
                        </div>
                        <div className='col-span-2 flex w-full justify-around'>
                            {mirrors.map(({label, axis, className}) => (
                                <button
                                    key={label}
                                    className='cursor-pointer flex flex-col items-center gap-1'
                                    aria-label={`Mirror ${label}`}
                                    onClick={()=>MirrorAxis(axis)}
                                >
                                    <Mirror
                                        style={{
                                            transition:'0.2s',
                                            transform:`scaleX(${iconFlips[axis] ? -1 : 1})`
                                        }}
                                        className={`size-8 ${className}`}
                                    />
                                    <span className='text-xs'>{label}</span>
                                </button>
                            ))}
                        </div>
                    </div>
            </PopoverContent>
        </Popover>
       
  )
}

