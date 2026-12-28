import React, { useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { TbShadow } from 'react-icons/tb'
import { useShallow } from 'zustand/shallow'
import { Button, Hider, QuickTip, Slider, Switcher } from '@/components/ui'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { ColorField, Group, SliderField, SwitchField, ToggleButton } from '@/components/widgets/SettingFields'
import { DialSlider } from '@/components/widgets/DialSlider'
import { useIsMobile } from '@/hooks'
import { usePlotStore } from '@/stores/PlotStore'

export const ShadingOptions = () => {
    const [showOpts, setShowOpts] = useState(false)
    const popoverSide = useIsMobile() ? 'top' : 'left'
    const {useLighting, useShadows, cameraAsSun, showSunHelper, sunAzimuth, sunElevation, sunStrength, worldColor} = usePlotStore(useShallow(s => ({
        useLighting: s.useLighting, useShadows: s.useShadows, cameraAsSun: s.cameraAsSun, showSunHelper: s.showSunHelper,
        sunAzimuth: s.sunAzimuth, sunElevation: s.sunElevation, sunStrength: s.sunStrength, worldColor: s.worldColor
    })))

    return (
        <Popover open={showOpts} onOpenChange={setShowOpts}>
            <PopoverTrigger asChild>
                <div className='flex items-center justify-between'>
                    <ChevronLeft className={`h-4 w-4 transition-transform duration-200 ${showOpts ? '' : 'rotate-180'} z-5`} />
                    <Button
                        variant='secondary'
                        className='flex items-center flex-grow p-1 px-4 h-10 border-solid border-gray border-[1px]'
                        contentClassName='w-full justify-between'
                    >
                        Shading
                        <TbShadow strokeWidth={1} className="size-6 mx-1" />
                    </Button>
                </div>
            </PopoverTrigger>
            <PopoverContent side={popoverSide} onOpenAutoFocus={e => e.preventDefault()}>
                <Group>
                    <SwitchField
                        id='use-lighting'
                        label='Use shading'
                        help='Shades blocks, spheres, and opaque DDA volumes. Shaded colors no longer match the colorbar exactly.'
                        checked={useLighting}
                        onChange={v => usePlotStore.setState({useLighting: v})}
                    />
                    <Hider show={useLighting}>
                        <Group>
                            <h1 className='flex justify-center'>Light Direction</h1>
                            <Switcher
                                className='!mb-0'
                                leftText='Sun'
                                rightText='Camera'
                                state={!cameraAsSun}
                                onClick={() => usePlotStore.setState({cameraAsSun: !cameraAsSun})}
                            />
                            <Hider show={!cameraAsSun}>
                                {/* Padding keeps the thumbs from being clipped by Hider's overflow-hidden */}
                                <div className='grid grid-cols-2 justify-items-center gap-2 py-2 text-sm font-medium'>
                                    <span>Azimuth</span>
                                    <span>Elevation</span>
                                    <DialSlider
                                        label='Sun azimuth'
                                        className='size-28'
                                        value={sunAzimuth}
                                        onChange={v => usePlotStore.setState({sunAzimuth: v})}
                                    >
                                        <span className='tabular-nums'>{sunAzimuth}°</span>
                                    </DialSlider>
                                    <div className='relative h-28'>
                                        <Slider
                                            aria-label='Sun elevation'
                                            orientation='vertical'
                                            className='data-[orientation=vertical]:min-h-0 cursor-pointer'
                                            min={-90} max={90} step={1}
                                            value={[sunElevation]}
                                            onValueChange={(vals: number[]) => usePlotStore.setState({sunElevation: vals[0]})}
                                        />
                                        <span className='absolute left-full top-1/2 -translate-y-1/2 ml-2 tabular-nums'>{sunElevation}°</span>
                                    </div>
                                </div>
                            </Hider>
                            <div className='grid grid-cols-2 gap-2'>
                                <QuickTip message='Only for sun light on blocks and opaque DDA volumes. Reduces performance' side='bottom'>
                                    <ToggleButton label='Shadows' checked={useShadows} onChange={v => usePlotStore.setState({useShadows: v})} disabled={cameraAsSun} />
                                </QuickTip>
                                <QuickTip message='Shows an arrow pointing towards the sun' side='bottom'>
                                    <ToggleButton label='Sun helper' checked={showSunHelper} onChange={v => usePlotStore.setState({showSunHelper: v})} disabled={cameraAsSun} />
                                </QuickTip>
                            </div>
                            <SliderField
                                label='Sun strength'
                                help='Brightness of the light, from the sun or the camera. Above 1, lit colors get brighter than the colorbar.'
                                min={0} max={3} step={0.05}
                                value={sunStrength}
                                onChange={v => usePlotStore.setState({sunStrength: v})}
                                action={<span className='text-sm tabular-nums'>{sunStrength.toFixed(2)}</span>}
                            />
                            <ColorField
                                label='World color'
                                defaultValue={worldColor}
                                onChange={e => usePlotStore.setState({worldColor: e.target.value})}
                            />
                        </Group>
                    </Hider>
                </Group>
            </PopoverContent>
        </Popover>
    )
}
