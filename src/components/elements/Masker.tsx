import React, { useState } from 'react'
import {Select, SelectTrigger, SelectContent, SelectItem, SelectValue, Input, Button} from '@/components/ui'
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import {normalize, denormalize} from '@/lib/helpers'
import { usePlotStore } from '@/stores/PlotStore'
import { useShallow } from 'zustand/shallow'
import { useGlobalStore } from '@/stores/GlobalStore'
import { useIsMobile, useValueScales } from '@/hooks'
import { ChevronLeft } from 'lucide-react'
import { TbLayersSubtract } from 'react-icons/tb'
export const Masker = () => {
    const {fillValue, setFillValue} = usePlotStore(useShallow(s => ({
        fillValue: s.fillValue, setFillValue: s.setFillValue
    })))
    const bivariate = useGlobalStore(s => s.bivariate)
    const valueScales = useValueScales();
    const [thisFillVal, setThisFillValue] = useState(denormalize(fillValue, valueScales.minVal, valueScales.maxVal))
    const [showMasks, setShowMasks] = useState(false)
    const masks = ["None", "Land", "Water"]
    const isMobile = useIsMobile();
    const popoverSide = isMobile ? "top" : "left";

    return (
        <Popover open={showMasks} onOpenChange={setShowMasks}>
            <PopoverTrigger asChild>
                <div className='flex items-center justify-between'>
			<ChevronLeft className={`h-4 w-4 transition-transform duration-200 ${
				showMasks ? '' : 'rotate-180'} z-5`} />
			<Button
				variant='secondary'
				className="flex items-center flex-grow p-1 px-4 h-10 border-solid border-gray border-[1px]"
				contentClassName="w-full justify-between"
			>
				Masking
				<TbLayersSubtract strokeWidth={1} className="size-6 mx-1" />
			</Button>
			</div>
            </PopoverTrigger>
            <PopoverContent side={popoverSide}>
                <div className='grid grid-cols-[auto_40%] items-center gap-2 mt-2 text-left'>
                    {!bivariate &&  <><div className='flex'>
                        <label htmlFor="maskValue"><h1>Mask Value</h1></label>
                        <Input
                            id='maskValue'
                            type='number'
                            defaultValue={denormalize(fillValue, valueScales.minVal, valueScales.maxVal)}
                            onChange={e=> setThisFillValue(parseFloat(e.target.value))}
                        />
                    </div>
                    <Button
                        disabled={normalize(thisFillVal, valueScales.minVal, valueScales.maxVal) === fillValue}
                        className='cursor-pointer'
                        onClick={()=>setFillValue(normalize(thisFillVal, valueScales.minVal, valueScales.maxVal))}
                    >Set Value
                    </Button></>
                    }
                    <h1>Mask Feature</h1>
                    <Select 
                        onValueChange={e=>{
                            const idx = masks.indexOf(e)
                            usePlotStore.setState({maskValue:idx})
                        }}
                        value={masks[usePlotStore.getState().maskValue]}
                    >
                    <SelectTrigger className='w-[100%]'>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {masks.map((val,idx)=>(
                        <SelectItem value={val} key={idx}>
                            {val}
                        </SelectItem>
                        ))}
                    </SelectContent>
                    </Select>
                </div>
            </PopoverContent>
        </Popover>
        
    )
}


