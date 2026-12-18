"use client";
import React, {useEffect, useState} from 'react'
import { ChevronRight } from 'lucide-react'
import { IoImage } from "react-icons/io5";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { Input, Hider, Button, Switcher, QuickTip, useCSSVariable } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import * as THREE from 'three';
import { useImageExportStore } from '@/stores/ImageExportStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { usePlotStore } from '@/stores/PlotStore';
import { useZarrStore } from '@/stores/ZarrStore';
import { useShallow } from 'zustand/shallow';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { BsBoxArrowRight } from "react-icons/bs";
import { FaLongArrowAltRight } from "react-icons/fa";
import { FieldLabel, CollapsibleSection, Group, Field, SwitchField, ColorField } from '@/components/widgets/SettingFields';
import LayoutEditor from './LayoutEditor';

const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);

// Label stacked above a full-width input
const StackedInput = ({id, label, ...props} : {id: string, label: string} & React.ComponentProps<typeof Input>) => (
    <div className='flex flex-col gap-1'>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Input id={id} className='h-8' {...props} />
    </div>
)

const ExportImageSettings = () => {
    const {
        includeBackground, includeColorbar, doubleSize, cbarLoc, cbarNum,
        useCustomRes, customRes, includeAxis, mainTitle, cbarLabels, cbarUnits, animate, timeRate,
        frames, frameRate, orbit, useTime, loopTime, orbitDeg, orbitDir, preview, previewExtent, keyFrames,
        ExportImg, EnableExport, setIncludeBackground, setIncludeColorbar,
        setDoubleSize, setCbarLoc, setCbarNum, setUseCustomRes, setCustomRes, setIncludeAxis,
        setHideAxis, setHideAxisControls, setMainTitle, setCbarLabels, setAnimate,
        setFrames, setFrameRate, setTimeRate, setOrbit, setUseTime, setLoopTime, setKeyFrameEditor,
        setCbarUnits, setPreview, setPreviewExtent, setOrbitDeg,
		textStyle, setTextStyle, PreviewImg, previewUrl, setPreviewUrl
    } = useImageExportStore(useShallow(s => s))
	const [showTextStyle, setShowTextStyle] = useState(false)
	const [showLayout, setShowLayout] = useState(false)
	const themeTextHex = '#' + new THREE.Color(useCSSVariable('--text-plot', '#ffffff')).getHexString()

    const {plotType, zSlice} = usePlotStore(useShallow(s => ({ plotType: s.plotType, zSlice: s.zSlice })))
    const {variable, variable2, dimArrays, bivariate, units} = useGlobalStore(useShallow(s => ({
        variable: s.variable, variable2: s.variable2, dimArrays: s.dimArrays, bivariate: s.bivariate, units: s.units
    })))
    const axisMapping = useZarrStore(s => s.axisMapping);
    const cbarLocList = bivariate
        ? ['bottomLeft', 'bottomRight', 'topLeft', 'topRight']
        : ['left', 'right', 'top', 'bottom']
    const resMode = useCustomRes ? 'custom' : doubleSize ? 'double' : 'screen'

    useEffect(()=>{
        const shapeLength = dimArrays?.length || 3;
        const zIdx = axisMapping?.z >= 0 ? axisMapping.z : Math.max(0, shapeLength - 3);
        const zArray = dimArrays[zIdx];
        const zLength = zArray?.length || 1;
        const sliceDist = zSlice[1] ? zSlice[1] - zSlice[0] : zLength - zSlice[0];
        setFrames(sliceDist);
    },[zSlice, dimArrays, axisMapping])

    const updateCbarLabels = (idx: number) => (e: React.ChangeEvent<HTMLInputElement>): void => {
        const newLabels = [...cbarLabels]
        newLabels[idx] = e.target.value
        setCbarLabels(newLabels)
    }
    const updateCbarUnits = (idx: number) => (e: React.ChangeEvent<HTMLInputElement>): void => {
        const newUnits = [...cbarUnits]
        newUnits[idx] = e.target.value
        setCbarUnits(newUnits)
    }
	const prepareExport = () => { setPreviewExtent(false); setHideAxisControls(true); setHideAxis(!includeAxis) }
	const sizeInput = (id: string, key: 'titleSize' | 'labelSize' | 'tickSize') => (
		<Input className='h-7' id={id} type='number' min={1} step={1} value={textStyle[key]} onChange={e => setTextStyle({[key]: parseInt(e.target.value) || 1})} />
	)

    return (
        <Popover>
            <PopoverTrigger asChild>
                <QuickTip message='Export view as Image'>
                    <div>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="cursor-pointer"
                            onClick={() => EnableExport()} // This just allows exporting to prevent the export module from firing when its loaded
                        >
                            <IoImage className="size-8"/>
                        </Button>
                    </div>
                </QuickTip>
            </PopoverTrigger>
            <PopoverContent
                side="right"
                className="w-[260px] max-h-[90vh] overflow-y-auto [&::-webkit-scrollbar]:hidden select-none"
            >
                <div className='flex flex-col gap-3'>
                    <div className='flex flex-col gap-2'>
                        <FieldLabel help='Export as an image or as a video'>Export as</FieldLabel>
                        <Switcher className='!mb-0' leftText='Image' rightText='Video' state={!animate} onClick={()=> setAnimate(!animate)} />
                    </div>

                    <CollapsibleSection title='Settings' defaultOpen>
                        {!animate &&
                            <SwitchField id='include-bg' label='Background' checked={includeBackground} onChange={setIncludeBackground} />
                        }
                        {plotType != 'sphere' &&
                            <SwitchField id='include-axis' label='Axis' checked={includeAxis} onChange={setIncludeAxis} />
                        }
                        <SwitchField id='include-cbar' label='Colorbar' checked={includeColorbar} onChange={setIncludeColorbar} />
                        <Hider show={includeColorbar}>
                            <Group className='ml-1 pl-3 border-l'>
                                <Field label='Location'>
                                    <Select value={cbarLoc} onValueChange={setCbarLoc}>
                                        <SelectTrigger className='h-7 w-full'>
                                            <SelectValue placeholder={cbarLoc}/>
                                        </SelectTrigger>
                                        <SelectContent>
                                            {cbarLocList.map((val)=>(
                                                <SelectItem key={val} value={val}>{capitalize(val)}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field label='Ticks' htmlFor='cbar-num'>
                                    <Input className='h-7' id='cbar-num' type="number" min={0} max={20} step={1} value={cbarNum} onChange={e => setCbarNum(parseInt(e.target.value) || 0)} />
                                </Field>
                            </Group>
                        </Hider>

                        <Field label='Resolution'>
                            <Select value={resMode} onValueChange={v => { setUseCustomRes(v === 'custom'); setDoubleSize(v === 'double'); setPreviewExtent(false) }}>
                                <SelectTrigger className='h-7 w-full'>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value='screen'>Screen</SelectItem>
                                    <SelectItem value='double'>2× screen</SelectItem>
                                    <SelectItem value='custom'>Custom</SelectItem>
                                </SelectContent>
                            </Select>
                        </Field>
                        <Hider show={useCustomRes}>
                            <Group className='ml-1 pl-3 border-l'>
                                <div className='grid grid-cols-2 gap-2'>
                                    <StackedInput id='res-width' label='Width' type='number' value={customRes[0]} onChange={e => setCustomRes([parseInt(e.target.value) || 2, customRes[1]])} />
                                    <StackedInput id='res-height' label='Height' type='number' value={customRes[1]} onChange={e => setCustomRes([customRes[0], parseInt(e.target.value) || 2])} />
                                </div>
                                <Button
                                    variant='outline'
                                    size='sm'
                                    className='cursor-pointer'
                                    onClick={()=>setPreviewExtent(!previewExtent)}
                                >
                                    {previewExtent ? 'Hide' : 'Show'} extent
                                </Button>
                            </Group>
                        </Hider>
                    </CollapsibleSection>
                    {/* TITLES */}
                    <CollapsibleSection title='Titles'>
						<Button size='sm' className='cursor-pointer' onClick={() => setShowLayout(true)}>
							Layout Editor <BsBoxArrowRight/>
						</Button>
                        <StackedInput id='main-title' label='Main title' value={mainTitle} onChange={e => setMainTitle(e.target.value)} />
                        {/* COLORBAR */}
                        <Hider show={includeColorbar}>
                            <Group>
                                <Field label={`Colorbar label${bivariate ? 's' : ''}`} htmlFor='cbar-title'>
                                    <div className='flex flex-col gap-1'>
                                        <Input id='cbar-title' className='h-7' placeholder={variable} value={cbarLabels[0]} onChange={updateCbarLabels(0)} />
                                        {bivariate && <Input id='cbar-title2' className='h-7' placeholder={variable2} value={cbarLabels[1]} onChange={updateCbarLabels(1)} />}
                                    </div>
                                </Field>
                                <Field label='Colorbar units' htmlFor='cbar-units'>
                                    <div className='flex flex-col gap-1'>
                                        <Input id='cbar-units' className='h-7' placeholder={units[0] ?? "undefined"} value={cbarUnits[0]} onChange={updateCbarUnits(0)} />
                                        {bivariate && <Input id='cbar-units2' className='h-7' placeholder={units[1] ?? "undefined"} value={cbarUnits[1]} onChange={updateCbarUnits(1)} />}
                                    </div>
                                </Field>
                            </Group>
                        </Hider>
                        <Popover open={showTextStyle} onOpenChange={setShowTextStyle}>
                            <PopoverTrigger asChild>
                                <div className='flex items-center justify-between mb-2'>
                                <Button variant='secondary' className="flex items-center flex-grow justify-center gap-2 p-1 h-auto border-solid border-gray border-[1px]">
                                    Text Styling
                                </Button>
                                <ChevronRight className={`h-4 w-4 transition-transform duration-200 ${showTextStyle ? '' : 'rotate-180'}`} />
                                </div>
                            </PopoverTrigger>
                            <PopoverContent side='right' className='w-[220px] select-none' onOpenAutoFocus={e => e.preventDefault()}>
                                    <p className='font-semibold'>Title</p>
                                    <Field label='Size' htmlFor='title-size'>{sizeInput('title-size', 'titleSize')}</Field>
                                    <ColorField label='Color' defaultValue={textStyle.titleColor ?? themeTextHex} onChange={e => setTextStyle({titleColor: e.target.value})} />
                                    <Hider show={includeColorbar}>
                                        <div className='pt-3' />
                                        <p className='font-semibold'>Colorbar</p>
                                        <Group>
                                            <Field label='Label size' htmlFor='label-size'>{sizeInput('label-size', 'labelSize')}</Field>
                                            <Field label='Tick size' htmlFor='tick-size'>{sizeInput('tick-size', 'tickSize')}</Field>
                                            <ColorField label='Text color' defaultValue={textStyle.cbarColor ?? themeTextHex} onChange={e => setTextStyle({cbarColor: e.target.value})} />
                                        </Group>
                                    </Hider>
                            </PopoverContent>
                        </Popover>
                    </CollapsibleSection>

				
                    <Hider show={animate}>
                        <CollapsibleSection title='Animation' defaultOpen>
                            <Field label='Frames' htmlFor='frames'>
                                <Input className='h-7' id="frames" type='number' step={1} value={frames} onChange={e => setFrames(parseInt(e.target.value) || 1)} />
                            </Field>
                            <Field label={`FPS (${(frames / frameRate || 0).toFixed(1)}s)`} htmlFor='fps'>
                                <Input className='h-7' id="fps" type='number' step={1} value={frameRate} onChange={e => setFrameRate(parseInt(e.target.value) || 1)} />
                            </Field>

                            <SwitchField id='use-orbit' label='Orbit' checked={orbit} onChange={setOrbit} />
                            <Hider show={orbit}>
                                <Group className='ml-1 pl-3 border-l'>
                                    <Field label='Degrees' htmlFor='orbit-deg'>
                                        <Input className='h-7' id="orbit-deg" type='number' step={1} value={orbitDeg} onChange={e => setOrbitDeg(parseInt(e.target.value) || 0)} />
                                    </Field>
                                    <Field label='Direction' htmlFor='orbit-dir'>
                                        <Button
                                            id='orbit-dir'
                                            variant='outline'
                                            size='sm'
                                            className='h-7 w-full cursor-pointer'
                                            onClick={()=>useImageExportStore.getState().flipOrbitDir()}
                                        >
                                            <FaLongArrowAltRight style={{ transform: orbitDir ? "rotate(180deg)" : "", transition: ".25s" }} />
                                        </Button>
                                    </Field>
                                </Group>
                            </Hider>

                            <SwitchField id='use-time' label='Animate time' checked={useTime} onChange={setUseTime} />
                            <Hider show={useTime}>
                                <Group className='ml-1 pl-3 border-l'>
                                    <Field label='Timesteps / sec' htmlFor='time-rate'>
                                        <Input className='h-7' id="time-rate" type='number' step={1} value={timeRate} onChange={e => setTimeRate(parseInt(e.target.value) || 1)} />
                                    </Field>
                                    <SwitchField id='loop-time' label='Loop time' checked={loopTime} onChange={setLoopTime} />
                                </Group>
                            </Hider>

                            <Button size='sm' className='cursor-pointer' onClick={()=>setKeyFrameEditor(true)}>
                                Keyframes{keyFrames?.size ? ` (${keyFrames.size})` : ''} <BsBoxArrowRight/>
                            </Button>
                            <div className='flex flex-col gap-2'>
                                <FieldLabel help='Choose export quality. Draft for fast test renders'>Quality</FieldLabel>
                                <Switcher className='!mb-0' leftText='Draft' rightText='Final' state={preview} onClick={()=> setPreview(!preview)} />
                            </div>
                        </CollapsibleSection>
                    </Hider>

					<div className='grid grid-cols-2 gap-2'>
						<Button variant='outline' className='cursor-pointer' onClick={() => { prepareExport(); PreviewImg() }}>
							Preview
						</Button>
						<Button variant='pink' className='cursor-pointer' onClick={() => { prepareExport(); ExportImg() }}>
							Export {animate ? 'MP4' : 'PNG'}
						</Button>
					</div>
                </div>
            </PopoverContent>
			<LayoutEditor open={showLayout} onOpenChange={open => { setShowLayout(open); if (!open) setPreviewUrl(undefined) }} refresh={() => { prepareExport(); PreviewImg() }} />
			<Dialog open={!!previewUrl && !showLayout} onOpenChange={open => !open && setPreviewUrl(undefined)}>
				<DialogContent className='sm:max-w-[90vw] max-h-[90vh] w-fit'>
					<DialogHeader>
						<DialogTitle>Export preview</DialogTitle>
					</DialogHeader>
					<img src={previewUrl} alt='Export preview' />
				</DialogContent>
			</Dialog>
        </Popover>
    )
}

export default ExportImageSettings
