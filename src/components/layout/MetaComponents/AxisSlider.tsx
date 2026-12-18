import { useState } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider, Button } from '@/components/ui';
import { InputSelector } from './InputSelector';
import { Trash2 } from 'lucide-react';
import { FaListOl } from "react-icons/fa";
import { IoMdList, IoMdSwap } from "react-icons/io";
export interface DimSelection {
	dataDim: number;
	start: number;
	stop: number;
	plotted: boolean;
}

interface SliderProps {
	dim: DimSelection;
	axis?: { name: string; color: string };
	removable: boolean;
	dimNames: string[];
	dimArrays: number[][];
	dimUnits: string[];
	onChange: (patch: Partial<DimSelection>) => void;
}

export const AxisSlider = ({ dim, axis, removable, dimNames, dimArrays, dimUnits, onChange }: SliderProps) => {
	const [useRawIndex, setUseRawIndex] = useState(false);
	const array = dimArrays[dim.dataDim];
	const maxIndex = array.length - 1;
	const setStart = (start: number) => onChange(dim.plotted ? { start } : { start, stop: start });
	const changeDim = (name: string) => {
		const dataDim = dimNames.indexOf(name);
		onChange({ dataDim, start: 0, stop: dim.plotted ? dimArrays[dataDim].length - 1 : 0 });
	};
	const togglePlotted = () => onChange({ plotted: !dim.plotted, start: 0, stop: dim.plotted ? 0 : maxIndex });

    return (
        <div className={`relative border border-l-2 rounded-md px-2 py-1.5 space-y-2 bg-muted/20 transition-colors 
                        ${dim.plotted ? 'border-l-[#644FF0]' : 'border-l-teal-700'}`}>
            <div className='flex justify-between w-full'>
                <Select
                    value={dimNames[dim.dataDim]}
                    onValueChange={changeDim}
                >
                    <SelectTrigger>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {dimNames.map((val, idx) => (
                            <SelectItem key={idx} value={val}>
                                {val}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <Button
                    variant='ghost'
                    onClick={()=> setUseRawIndex(x => !x)}
                >
                    <FaListOl className='text-muted-foreground/80'/>
                    <IoMdSwap className='size-7'/>
                    <IoMdList className='text-muted-foreground/80'/>
                </Button>
                <div className='flex'>
                    {removable && <Trash2 
                        className="rounded p-0.5 text-muted-foreground/50 hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                        onClick={togglePlotted}
                    />}
                    {axis && <span className={`text-xs font-bold px-2 py-1 h-6 flex items-center border rounded-md ${axis.color}`}>
                    {axis.name}
                    </span>}
                </div>
            </div>

            <div className="space-y-2 pb-0.5">
                <Slider
                    min={0}
                    max={maxIndex}
                    step={1}
                    value={dim.plotted ? [dim.start, dim.stop] : [dim.start]}
                    onValueChange={([start, stop = start]) => onChange({ start, stop })}
                    className="w-full cursor-pointer [&_[data-slot=slider-track]]:h-0.5 [&_[data-slot=slider-thumb]]:h-3 [&_[data-slot=slider-thumb]]:w-3"
                />
            </div>
            <div className={`flex w-full items-center ${dim.plotted ? "justify-between" : "justify-around"} gap-2`}>
                <InputSelector array={array} idx={dim.start} units={dimUnits[dim.dataDim] ?? ''} useRaw={useRawIndex} setIdx={setStart} />
                {dim.plotted && <InputSelector array={array} idx={dim.stop} units={dimUnits[dim.dataDim] ?? ''} useRaw={useRawIndex} setIdx={stop => onChange({ stop })} />}
            </div>
        </div>
    )
}

