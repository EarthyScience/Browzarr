import React, { useState } from 'react'
import { Button } from '../ui';
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { FaArrowRotateRight } from 'react-icons/fa6';
import { IoMdSwap } from 'react-icons/io';
import { Mirror } from '../widgets/Icons';
import { ChevronLeft } from 'lucide-react';
import { TbRotate3D } from 'react-icons/tb';
import { useIsMobile, usePlotTransform } from '@/hooks';
import { AXIS_COLORS, IDENTITY_ORIENTATION, mirror, quarterTurn, type Orientation } from '@/lib/plotTransform';
import { usePlotStore } from '@/stores/PlotStore';

const STILL_ICONS = { turnX: 0, turnZ: 0, flips: [false, false, false] }
const [X_COLOR, , Z_COLOR] = AXIS_COLORS

type RotateButtonProps = { label: string; color: string; turns: number; direction: number; onClick: () => void }

const RotateButton = ({ label, color, turns, direction, onClick }: RotateButtonProps) => (
    <button
        className='cursor-pointer flex flex-col items-center gap-1'
        aria-label={`Rotate ${label}`}
        onClick={onClick}
    >
        <div className='relative'>
            <div
                className='absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full'
                style={{ backgroundColor: color }}
            />
            <FaArrowRotateRight
                size={30}
                style={{
                    transition: '0.2s',
                    rotate: `${turns * 90}deg`,
                    scale: `${direction} 1`
                }}
            />
        </div>
        <span className='text-xs' style={{ color }}>{label}</span>
    </button>
)

export const Transformations = () => {
    const showTransformAxis = usePlotStore(s => s.showTransformAxis)
    const orientation = usePlotTransform()
    const hasDepth = usePlotStore(s => s.plotType !== 'flat' || s.displaceFaces)
    const [showTransform, setShowTransform] = useState(false)
    const [rotDir, setRotDir] = useState(1)
    const [clickedIcons, setClickedIcons] = useState(STILL_ICONS)
    const icons = orientation === IDENTITY_ORIENTATION ? STILL_ICONS : clickedIcons 
    const canMirror = (axis: 0 | 1 | 2) => hasDepth || orientation[axis].source !== 2; // Mirroring a plane along its depth does nothing
    const canReset = orientation.some(({source, reversed}, i) =>
        source !== IDENTITY_ORIENTATION[i].source || (reversed && (hasDepth || source !== 2)));
    const mirrors = ([
        { label: 'X', axis: 0, className: '' },
        { label: 'Y', axis: 1, className: 'rotate-90' },
        { label: 'Z', axis: 2, className: 'rotate-45' },
    ] as const).filter(({axis}) => canMirror(axis))
    function transform(newOrientation: Orientation, movedIcons: Partial<typeof STILL_ICONS>){
        usePlotStore.setState({orientation: newOrientation});
        setClickedIcons({...icons, ...movedIcons});
    }
    function RotateX(){
        transform(rotDir > 0 ? quarterTurn(orientation, 1, 2) : quarterTurn(orientation, 2, 1), {turnX: icons.turnX + rotDir});
    }
    function RotateZ(){ 
        transform(rotDir > 0 ? quarterTurn(orientation, 1, 0) : quarterTurn(orientation, 0, 1), {turnZ: icons.turnZ + rotDir});
    }
    function MirrorAxis(axis: 0 | 1 | 2){
        transform(mirror(orientation, axis), {flips: icons.flips.map((flipped, i) => i === axis ? !flipped : flipped)});
    }
    function ResetTransforms(){
        usePlotStore.setState({orientation: IDENTITY_ORIENTATION});
        setRotDir(1);
    }
    const isMobile = useIsMobile();
    const popoverSide = isMobile ? "top" : "left";
    return (
        <Popover open={showTransform} onOpenChange={setShowTransform}>
            <PopoverTrigger asChild>
                <div className='flex items-center justify-between'>
                <ChevronLeft className={`h-4 w-4 transition-transform duration-200 ${
                    showTransform ? '' : 'rotate-180'} z-5`} />
                <Button
                    variant='secondary'
                    className="flex items-center flex-grow p-1 px-4 h-10 border-solid border-gray border-[1px]"
                    contentClassName="w-full justify-between"
                >
                    Transformation
                    <TbRotate3D strokeWidth={1} className="size-6 mx-1" />
                </Button>
                </div>
            </PopoverTrigger>
            <PopoverContent side={popoverSide}>
                 <div className='grid grid-cols-2 gap-4 place-items-center'>
                    {/* Buttons */}
                        <div className='col-span-2 flex space-around items-center'>
                        <Button
                            variant='outline'
                            onClick={()=>usePlotStore.setState({showTransformAxis: !showTransformAxis})}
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
                        <RotateButton label='X' color={X_COLOR} turns={icons.turnX} direction={rotDir} onClick={RotateX} />
                        <button
                            className='cursor-pointer transition-transform duration-150 active:scale-[0.85]'
                            onClick={()=>setRotDir(rotDir*-1)}
                        >
                            <IoMdSwap size={25}/>
                        </button>
                        <RotateButton label='Z' color={Z_COLOR} turns={icons.turnZ} direction={rotDir} onClick={RotateZ} />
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
                                        size={32}
                                        color={AXIS_COLORS[axis]}
                                        style={{
                                            transition:'0.2s',
                                            transform:`scaleX(${icons.flips[axis] ? -1 : 1})`
                                        }}
                                        className={className}
                                    />
                                    <span className='text-xs' style={{color: AXIS_COLORS[axis]}}>{label}</span>
                                </button>
                            ))}
                        </div>
                    </div>
            </PopoverContent>
        </Popover>
       
  )
}

