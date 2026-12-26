import React, { useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import { useShallow } from 'zustand/shallow'
import { Button, Hider, QuickTip, Slider, Switcher } from '@/components/ui'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { ColorField, Group, SwitchField } from '@/components/widgets/SettingFields'
import { DialSlider } from '@/components/widgets/DialSlider'
import { useIsMobile } from '@/hooks'
import { usePlotStore } from '@/stores/PlotStore'

// Toggle carrying its own label, so two fit side by side. Filled when on
const OptionButton = ({label, help, checked, onChange, disabled} : {
    label: string,
    help: string,
    checked: boolean,
    onChange: (val: boolean) => void,
    disabled?: boolean,
}) => (
    <QuickTip message={help} side='bottom'>
        <Button
            size='sm'
            variant={checked ? 'default' : 'outline'}
            className='h-7 w-full cursor-pointer'
            aria-pressed={checked}
            disabled={disabled}
            onClick={() => onChange(!checked)}
        >
            {label}
        </Button>
    </QuickTip>
)

export const ShadingOptions = () => {
    const [showOpts, setShowOpts] = useState(false)
    const popoverSide = useIsMobile() ? 'top' : 'left'
    const {useLighting, useShadows, cameraAsSun, showSunHelper, sunAzimuth, sunElevation, worldColor} = usePlotStore(useShallow(s => ({
        useLighting: s.useLighting, useShadows: s.useShadows, cameraAsSun: s.cameraAsSun, showSunHelper: s.showSunHelper,
        sunAzimuth: s.sunAzimuth, sunElevation: s.sunElevation, worldColor: s.worldColor
    })))

    return (
        <Popover open={showOpts} onOpenChange={setShowOpts}>
            <PopoverTrigger asChild>
                <div className='flex items-center justify-between my-2'>
                    <ChevronLeft className={`h-4 w-4 transition-transform duration-200 ${showOpts ? '' : 'rotate-180'} z-5`} />
                    <Button
                        variant='secondary'
                        className='flex items-center flex-grow justify-center gap-2 my-[-10px] p-1 h-auto border-solid border-gray border-[1px]'
                    >
                        Shading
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
                                <OptionButton
                                    label='Shadows'
                                    help='Not supported in Raymarcher. Reduces performance'
                                    checked={useShadows}
                                    onChange={v => usePlotStore.setState({useShadows: v})}
                                />
                                <OptionButton
                                    label='Sun helper'
                                    help='Shows an arrow pointing towards the sun'
                                    checked={showSunHelper}
                                    onChange={v => usePlotStore.setState({showSunHelper: v})}
                                    disabled={cameraAsSun}
                                />
                            </div>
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
