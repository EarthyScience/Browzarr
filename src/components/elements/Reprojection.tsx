import { usePlotStore } from '@/stores/PlotStore'
import React, { useRef, useState } from 'react'
import { useShallow } from 'zustand/shallow'
import { Hider } from '@/components/ui'
import { ChevronLeft } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button, QuickTip } from '@/components/ui'
import { checkProjString, reproject, resetProjection } from '@/gpu/textures/ProjectionTexture'
import { TbReplace, TbWorldSearch, TbHelpCircle } from "react-icons/tb";
import { RxReset } from "react-icons/rx";
import { Robinson } from '../widgets/Icons'
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { useIsMobile } from '@/hooks'
import { epsgToProj } from '@/data/geo/epsgToProj'

const crsClass = 'text-[var(--chart-2)]'
const iconButtonClass = 'shrink-0 rounded-md p-2 hover:bg-muted cursor-pointer transition-colors'

export const Reprojection = () => {
    const {destCRS, nativeCRS, is360Deg} = usePlotStore(useShallow(s => ({
        destCRS: s.destCRS,
        nativeCRS: s.nativeCRS,
        is360Deg: s.is360Deg
    })))
    const [showRepro, setShowRepro] = useState(false)
    const [changeNativeCRS, setChangeNativeCRS] = useState(false)

	const [tempCRS, setTempCRS] = useState('')
    const repRes = useRef(256)
    const [showFetchError, setShowFetchError] = useState(false)
    const fadeTimeout = useRef<ReturnType<typeof setTimeout>>(undefined)

    function handleNativeCRS(){
		if (checkProjString(tempCRS)){
			usePlotStore.setState({ nativeCRS: tempCRS })
            setChangeNativeCRS(false)
        }
    }
    function showFetchErrorPopup(){
        clearTimeout(fadeTimeout.current)
        setShowFetchError(true)
        fadeTimeout.current = setTimeout(() => setShowFetchError(false), 1000)
    }
	function lookupEPSG(value: string, apply: (projString: string) => void){
		const code = Number(value.trim().replace(/^epsg:/i, ''))
		if (!Number.isInteger(code) || code <= 0) return showFetchErrorPopup()
		epsgToProj(code).then(apply).catch(showFetchErrorPopup)
	}
	const lookupButton = (value: string, apply: (projString: string) => void) => (
		<QuickTip message='Enter an EPSG code (e.g. 3857), then click to fetch its proj string' side='top'>
			<button className={iconButtonClass} disabled={!value} onClick={() => lookupEPSG(value, apply)}>
				<TbWorldSearch className="h-4 w-4" />
			</button>
		</QuickTip>
	)
    const isMobile = useIsMobile();
    const popoverSide = isMobile ? "top" : "left";
    return (
        <div className="space-y-2">
            <Popover open={showRepro} onOpenChange={setShowRepro}>
                <PopoverTrigger asChild>
                    <div className='flex items-center justify-between'>
                    <ChevronLeft className={`h-4 w-4 transition-transform duration-200 ${
                        showRepro ? '' : 'rotate-180'} z-5`} />
                    <Button
                        variant='secondary'
                        className="flex items-center flex-grow p-1 h-auto px-4 border-solid border-gray border-[1px]"
                        contentClassName="w-full justify-between"
                    >
                        Reprojection
                        <Robinson strokeWidth={2} className="size-8" />
                    </Button>
                    </div>
                </PopoverTrigger>
                <PopoverContent side={popoverSide} onOpenAutoFocus={e => e.preventDefault()}>
                    <div className="space-y-3">
                        { is360Deg &&
                        <div className='warn-box'>
                            360° coordinates may behave unexpectedly.
                        </div>
                        }
						<div>
							<div className="flex items-center justify-between">
								<p className="font-semibold">1. Native CRS</p>
								<div className="flex">
									<QuickTip message='Reset reprojection back to native' side='top'>
										<button className={iconButtonClass} onClick={resetProjection}>
											<RxReset className="h-4 w-4" />
										</button>
									</QuickTip>
									<QuickTip message='Update/change the native CRS' side='top'>
										<button className={iconButtonClass} onClick={() => setChangeNativeCRS(x => !x)}>
											<TbReplace className="h-4 w-4" />
										</button>
									</QuickTip>
								</div>
							</div>
							<div className="break-all max-h-20 overflow-scroll no-scrollbar rounded-md border border-[#333] bg-[var(--background-modal)] px-2 py-2 font-mono text-sm whitespace-pre-wrap">
								{nativeCRS
									? <span className={crsClass}>{nativeCRS}</span>
									: <span className="text-muted-foreground">No CRS detected — set one below</span>}
							</div>
						</div>
						<Hider show={!nativeCRS || changeNativeCRS}>
							<div className="flex flex-col gap-2 rounded-md border border-dashed border-muted-foreground/30 p-3">
								<div className="flex items-center gap-1">
									<Input
										value={tempCRS}
										onChange={e => setTempCRS(e.target.value)}
										placeholder="EPSG code or proj string"
									/>
									{lookupButton(tempCRS, setTempCRS)}
								</div>
								<Button className="cursor-pointer w-full" onClick={handleNativeCRS} disabled={!tempCRS}>
									Set native CRS
								</Button>
							</div>
						</Hider>
						<div>
							<p className="font-semibold">2. Target CRS</p>
							<div className="flex items-center gap-1">
								<Input
									value={destCRS ?? ""}
									onChange={e => usePlotStore.setState({ destCRS: e.target.value })}
									placeholder="EPSG code or proj string"
								/>
								{lookupButton(destCRS ?? "", projString => usePlotStore.setState({ destCRS: projString }))}
							</div>
							<p className={`text-red-500 text-sm transition-opacity duration-300 ${showFetchError ? 'opacity-100' : 'opacity-0'}`}>
								Failed to fetch EPSG code
							</p>
						</div>
						<div className="flex items-center justify-between gap-2">
							<QuickTip message='Grid size of the reprojected texture. Higher is sharper but slower' side='top'>
								<p className="font-semibold flex items-center gap-1">3. Resolution <TbHelpCircle className="h-4 w-4" /></p>
							</QuickTip>
							<Input
								className='w-24 appearance-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none'
								type="number"
								defaultValue={repRes.current}
								step={1}
								onChange={e => { const val = parseInt(e.target.value); repRes.current = isNaN(val) ? 256 : val; }}
							/>
						</div>
						<Button
							variant='pink'
							className="cursor-pointer w-full"
							onClick={() => reproject(repRes.current)}
							disabled={!destCRS || !nativeCRS || isNaN(repRes.current)}
						>
							Reproject
						</Button>
					</div>
                </PopoverContent>
            </Popover>
        </div>
    )
}
