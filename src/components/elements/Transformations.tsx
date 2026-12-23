import React, { useState } from 'react'
import { Button } from '../ui';
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { FaArrowRotateRight } from 'react-icons/fa6';
import { IoMdSwap } from 'react-icons/io';
import { usePlotTransformStore } from '@/stores/PlotTransformStore';
import { useShallow } from 'zustand/shallow';
import { Mirror } from '../widgets/Icons';
import { ChevronLeft } from 'lucide-react';
import { useIsMobile } from '@/hooks';
import { usePlotStore } from '@/stores/PlotStore';


export const Transformations = () => {
    const {rotateX, rotateZ, mirrorX, mirrorY, mirrorZ, showTransformAxis,
        setRotateX, setRotateZ, setMirrorX, setMirrorY, setMirrorZ, setShowTransformAxis, resetTransforms} = usePlotTransformStore(useShallow(s => s))
    const isFlat = usePlotStore(s => s.plotType === 'flat') // Flat plots only transform within their plane
    const [showTransform, setShowTransform] = useState(false)
    const [rotDir, setRotDir] = useState(1)
    const canReset = mirrorX || mirrorY || mirrorZ || rotateX % 4 != 0 || rotateZ % 4 != 0;
    const mirrors = [
        { label: 'X', active: mirrorX, setActive: setMirrorX, className: '' },
        { label: 'Y', active: mirrorY, setActive: setMirrorY, className: 'rotate-90' },
        ...(isFlat ? [] : [{ label: 'Z', active: mirrorZ, setActive: setMirrorZ, className: 'rotate-45' }]),
    ]
    function ResetTransforms(){
        resetTransforms();
        setRotDir(1);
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
                        {isFlat ? <div/> : <div className='flex flex-col items-center gap-1'>
                        <button
                            style={{
                            position:'relative',
                            }}
                            className='cursor-pointer'
                            aria-label='Rotate X'
                            onClick={()=>setRotateX(rotateX + rotDir)}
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
                                rotate:`${rotateX*90}deg`,
                                scale:`${rotDir} 1`
                            }}
                            />
                        </button>
                        <span className='text-xs'>X</span>
                        </div>}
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
                            onClick={()=>setRotateZ(rotateZ + rotDir)}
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
                                rotate:`${rotateZ*90}deg`,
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
                            {mirrors.map(({label, active, setActive, className}) => (
                                <button
                                    key={label}
                                    className='cursor-pointer flex flex-col items-center gap-1'
                                    aria-label={`Mirror ${label}`}
                                    aria-pressed={active}
                                    onClick={()=>setActive(!active)}
                                >
                                    <Mirror
                                        style={{
                                            transition:'0.2s',
                                            transform:`scaleX(${active ? -1 : 1})`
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

