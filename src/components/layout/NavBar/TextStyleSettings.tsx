"use client";
import React from 'react'
import * as THREE from 'three';
import { Input, Hider, useCSSVariable } from "@/components/ui";
import { useImageExportStore } from '@/stores/ImageExportStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { useShallow } from 'zustand/shallow';
import { Group, Field, SwitchField, ColorField } from '@/components/widgets/SettingFields';

export const TextStyleSettings = () => {
	const {textStyle, setTextStyle, includeColorbar, setIncludeColorbar, mainTitle, setMainTitle, cbarLabels, setCbarLabels, cbarUnits, setCbarUnits, cbarNum, setCbarNum} = useImageExportStore(useShallow(s => s))
	const {variable, variable2, units, bivariate} = useGlobalStore(useShallow(s => ({variable: s.variable, variable2: s.variable2, units: s.units, bivariate: s.bivariate})))
	const themeTextHex = '#' + new THREE.Color(useCSSVariable('--text-plot', '#ffffff')).getHexString()
	const sizeInput = (id: string, key: 'titleSize' | 'labelSize' | 'tickSize') => (
		<Input className='h-7' id={id} type='number' min={1} step={1} value={textStyle[key]} onChange={e => setTextStyle({[key]: parseInt(e.target.value) || 1})} />
	)
	const textInput = (id: string, values: string[], setValues: (values: string[]) => void, index: number, placeholder: string | undefined) => (
		<Input id={id} className='h-7' placeholder={placeholder} value={values[index]} onChange={e => { const next = [...values]; next[index] = e.target.value; setValues(next) }} />
	)
	return (
		<div className='w-[220px] flex flex-col gap-2'>
			<p className='font-semibold'>Title</p>
			<Field label='Main title' htmlFor='main-title'>
				<Input id='main-title' className='h-7' value={mainTitle} onChange={e => setMainTitle(e.target.value)} />
			</Field>
			<Field label='Size' htmlFor='title-size'>{sizeInput('title-size', 'titleSize')}</Field>
			<ColorField label='Color' defaultValue={textStyle.titleColor ?? themeTextHex} onChange={e => setTextStyle({titleColor: e.target.value})} />
			<div className='pt-3' />
			<SwitchField id='include-cbar' label='Colorbar' checked={includeColorbar} onChange={setIncludeColorbar} />
			<Hider show={includeColorbar}>
				<p className='font-semibold'>Colorbar</p>
				<Group>
					<Field label={`Label${bivariate ? 's' : ''}`} htmlFor='cbar-title'>
						<div className='flex flex-col gap-1'>
							{textInput('cbar-title', cbarLabels, setCbarLabels, 0, variable)}
							{bivariate && textInput('cbar-title2', cbarLabels, setCbarLabels, 1, variable2)}
						</div>
					</Field>
					<Field label='Units' htmlFor='cbar-units'>
						<div className='flex flex-col gap-1'>
							{textInput('cbar-units', cbarUnits, setCbarUnits, 0, units[0] ?? "undefined")}
							{bivariate && textInput('cbar-units2', cbarUnits, setCbarUnits, 1, units[1] ?? "undefined")}
						</div>
					</Field>
					<Field label='Ticks' htmlFor='cbar-num'>
						<Input className='h-7' id='cbar-num' type='number' min={0} max={20} step={1} value={cbarNum} onChange={e => setCbarNum(parseInt(e.target.value) || 0)} />
					</Field>
					<Field label='Label size' htmlFor='label-size'>{sizeInput('label-size', 'labelSize')}</Field>
					<Field label='Tick size' htmlFor='tick-size'>{sizeInput('tick-size', 'tickSize')}</Field>
					<ColorField label='Text color' defaultValue={textStyle.cbarColor ?? themeTextHex} onChange={e => setTextStyle({cbarColor: e.target.value})} />
				</Group>
			</Hider>
		</div>
	)
}
