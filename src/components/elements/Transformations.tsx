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



export const Transformations = () => {
    const {rotateX, rotateZ, mirrorVertical, mirrorHorizontal, showTransformAxis, setRotateX, setRotateZ, setMirrorVertical, setMirrorHorizontal} = usePlotTransformStore(useShallow(s => ({
        rotateX: s.rotateX, rotateZ: s.rotateZ, showTransformAxis: s.showTransformAxis,
        mirrorVertical: s.mirrorVertical, mirrorHorizontal: s.mirrorHorizontal,
        setRotateX: s.setRotateX, setRotateZ: s.setRotateZ, 
        setMirrorVertical: s.setMirrorVertical, setMirrorHorizontal: s.setMirrorHorizontal
    })))
    const [showTransform, setShowTransform] = useState(false)
    const [xAngle, setXAngle] = useState(rotateX)
    const [zAngle, setZAngle] = useState(rotateZ)
    const [rotDir, setRotDir] = useState(1)
    const canReset = (
        mirrorHorizontal == true ||
        mirrorVertical == true ||
        rotateX % 4 != 0 ||
        rotateZ % 4 != 0
    );
    function ResetTransforms(){
        setRotateX(0);
        setRotateZ(0);
        setXAngle(0);
        setZAngle(0);
        setRotDir(1);
        setMirrorHorizontal(false);
        setMirrorVertical(false)
        return null;
    }
    const isMobile = useIsMobile();
    const popoverSide = isMobile ? "top" : "left";
  const mod = (a: number, b: number) => ((a % b) + b) % b; // JS doesn't actually have a module operator. So need our own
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
                            onClick={()=>usePlotTransformStore.setState({showTransformAxis:!showTransformAxis})}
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
                        <button
                            style={{
                            position:'relative',
                            }}
                            className='cursor-pointer'
                            onClick={()=>{setRotateX(mod(rotateX + rotDir, 4)); setXAngle(x=> x + rotDir)}}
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
                                rotate:`${xAngle*90}deg`,
                                scale:`${rotDir} 1`
                            }}
                            />
                        </button>
                        <button
                            className='cursor-pointer transition-transform duration-150 active:scale-[0.85]'
                            onClick={()=>setRotDir(rotDir*-1)}
                        >
                            <IoMdSwap size={25}/>
                        </button>
                        <button
                            style={{
                            position:'relative',
                            }}
                            className='cursor-pointer'
                            onClick={()=>{setRotateZ(mod(rotateZ + rotDir, 4)); setZAngle(x=> x + rotDir)}}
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
                                rotate:`${zAngle*90}deg`,
                                scale:`${rotDir} 1`
                            }}
                            />
                        </button>
                        </div>
                        
                        {/* Mirror */}
                        <div className='col-span-2'>
                        <b>Mirror</b>
                        </div>
                        <button
                        className='cursor-pointer'
                        onClick={()=>setMirrorHorizontal(!mirrorHorizontal)}
                        >
                        <Mirror 
                            style={{
                            transition:'0.2s',
                            transform:`scaleX(${mirrorHorizontal ? -1 : 1})`
                            }}
                            className='size-8'
                        />
                        </button>
                        <button
                        className='cursor-pointer'
                        onClick={()=>setMirrorVertical(!mirrorVertical)}
                        >
                        <Mirror 
                            style={{
                            transition:'0.2s',
                            transform:`scaleX(${mirrorVertical ? -1 : 1})`
                            }}
                            className='rotate-90 size-8'
                        />
                        </button>
                    </div>
            </PopoverContent>
        </Popover>
       
  )
}

