"use client";

import React, { useEffect } from 'react'
import { VscGraphLine } from "react-icons/vsc"; //Use this if you hate the svg
import { usePlotStore } from '@/stores/PlotStore';
import { useShallow } from 'zustand/shallow';
import '../css/PlotLineButton.css'
import { Button } from "@/components/ui/button-enhanced"
import { useGlobalStore } from '@/stores/GlobalStore';
import { QuickTip } from '@/components/widgets/QuickTip';

const PlotLineButton = () => {
    const {selectTransect, resetAnim, displaceFaces, plotType, setSelectTransect, setResetAnim} = usePlotStore(useShallow(s => s))
    const isFlat = useGlobalStore(s => s.isFlat)
    const instanced = ['sphere','flatMap'].includes(plotType) && displaceFaces
    const exception = instanced || isFlat
    useEffect(()=>{//Disable transect mode if switching to Flat mode and already enabled
      if (isFlat && selectTransect){
        setSelectTransect(false)
      }
    },[isFlat])
    const tooltipMsg = () =>{
      if (isFlat){
        return "Data is flat. No transects available"
      } else if (instanced){
        return "Transect select doesn't work when using instancing (Displacement of faces)"
      } else{
        return "While active, click the volume to view 1D transects through the given dimension."
      }
    }
  return (
    <QuickTip message={tooltipMsg()} >
      <div> 
        <Button
          variant="ghost"
          size="icon"
          className="size-10 cursor-pointer"
          disabled={exception}
          onClick={() => {setResetAnim(!resetAnim); setSelectTransect(!selectTransect)}}
        >
          <VscGraphLine
            className="size-6"
            style={{
            color: selectTransect ? "gold" : "var(--text-plot)",
            filter: selectTransect ? "drop-shadow(0px 0px 10px gold)" : "",
          }}/>
        </Button>
      </div>
    </QuickTip>
  )
}

export default PlotLineButton
