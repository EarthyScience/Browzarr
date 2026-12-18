"use client";
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui";
import { useImageExportStore } from '@/stores/ImageExportStore';
import { useGlobalStore } from '@/stores/GlobalStore';
import { useShallow } from 'zustand/shallow';
import { GetCbarGeometry, GetTitleGeometry } from '@/components/elements/ExportCanvas';
import { FaRotateLeft } from "react-icons/fa6";
import {TextStyleSettings} from './TextStyleSettings';

type Box = { left: number, top: number, width: number, height: number }
type Commit = (dx: number, dy: number, scale: number) => void

const rotationOrder = ['bottom', 'right', 'top', 'left']

const DragBox = ({box, imageSize, origin, onCommit}: {box: Box, imageSize: [number, number], origin: string, onCommit: Commit}) => {
	const [drag, setDrag] = useState({dx: 0, dy: 0, scale: 1})
	const boxRef = useRef<HTMLDivElement>(null)
	const start = useRef<{x: number, y: number, resize: boolean, displayScale: number} | null>(null)
	const percent = (value: number, total: number) => `${100 * value / total}%`

	const onPointerDown = (resize: boolean) => (e: React.PointerEvent) => {
		e.stopPropagation()
		e.currentTarget.setPointerCapture(e.pointerId)
		const displayScale = boxRef.current!.parentElement!.getBoundingClientRect().width / imageSize[0]
		start.current = {x: e.clientX, y: e.clientY, resize, displayScale}
	}
	const onPointerMove = (e: React.PointerEvent) => {
		if (!start.current) return
		const dx = e.clientX - start.current.x
		const dy = e.clientY - start.current.y
		const displayWidth = box.width * start.current.displayScale
		setDrag(start.current.resize ? {dx: 0, dy: 0, scale: Math.max(0.1, (displayWidth + dx) / displayWidth)} : {dx, dy, scale: 1})
	}
	const onPointerUp = () => {
		if (!start.current) return
		const {displayScale} = start.current
		start.current = null
		onCommit(drag.dx / (imageSize[0] * displayScale), drag.dy / (imageSize[1] * displayScale), drag.scale)
		setDrag({dx: 0, dy: 0, scale: 1})
	}

	return (
		<div
			ref={boxRef}
			className='absolute border-2 border-dashed border-pink-500 cursor-move touch-none'
			style={{
				left: percent(box.left, imageSize[0]), top: percent(box.top, imageSize[1]),
				width: percent(box.width, imageSize[0]), height: percent(box.height, imageSize[1]),
				transform: `translate(${drag.dx}px, ${drag.dy}px) scale(${drag.scale})`, transformOrigin: origin
			}}
			onPointerDown={onPointerDown(false)} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
		>
			<div className='absolute -right-1.5 -bottom-1.5 size-3 bg-pink-500 cursor-nwse-resize' onPointerDown={onPointerDown(true)} />
		</div>
	)
}

const LayoutEditor = ({open, onOpenChange, refresh}: {open: boolean, onOpenChange: (open: boolean) => void, refresh: () => void}) => {
	const {previewUrl, mainTitle, includeColorbar, cbarLoc, textStyle, cbarLabels, cbarUnits, cbarNum, titlePos, titleScale, cbarPos, cbarScale, setLayout, setCbarLoc} = useImageExportStore(useShallow(s => s))
	const bivariate = useGlobalStore(s => s.bivariate)
	const imageRef = useRef<HTMLImageElement>(null)
	const [imageSize, setImageSize] = useState<[number, number] | null>(null)

	const initialCbarLoc = useRef(cbarLoc)
	useEffect(() => { if (open) initialCbarLoc.current = useImageExportStore.getState().cbarLoc }, [open])
	useEffect(() => { if (open) refresh() }, [open, textStyle, mainTitle, includeColorbar, cbarLabels, cbarUnits, cbarNum])

	const onImageLoad = () => {
		const image = imageRef.current
		if (!image) return
		setImageSize([image.naturalWidth, image.naturalHeight])
	}

	const titleBox = useMemo(() => {
		if (!imageSize || !mainTitle) return null
		const {x, y, fontSize} = GetTitleGeometry(...imageSize)
		const context = document.createElement('canvas').getContext('2d')
		if (!context) return null
		context.font = `${fontSize}px "Segoe UI"`
		return {left: x, top: y - fontSize / 2, width: context.measureText(mainTitle).width, height: fontSize}
	}, [imageSize, mainTitle, textStyle, titlePos, titleScale])

	const cbarBox = useMemo(() => {
		if (!imageSize || !includeColorbar) return null
		const {cbarStartPos, cbarTop, cbarWidth, cbarHeight} = GetCbarGeometry(...imageSize)
		return {left: cbarStartPos, top: cbarTop, width: cbarWidth, height: cbarHeight}
	}, [imageSize, includeColorbar, cbarLoc, cbarPos, cbarScale, bivariate])

	const update = (layout: Parameters<typeof setLayout>[0]) => { setLayout(layout); refresh() }
	const anchor = (x: number, y: number, dx: number, dy: number): [number, number] => imageSize ? [x / imageSize[0] + dx, y / imageSize[1] + dy] : [0, 0]

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className='sm:max-w-[90vw] max-h-[90vh] w-max overflow-y-auto select-none'>
				<DialogHeader>
					<DialogTitle>Layout editor</DialogTitle>
				</DialogHeader>
				<div className='flex flex-col md:flex-row gap-4 items-start'>
					<div className='relative min-w-0'>
						{previewUrl && <img ref={imageRef} src={previewUrl} alt='Layout preview' className='block max-w-full max-h-[60vh] md:max-h-[75vh]' draggable={false} onLoad={onImageLoad} />}
						{imageSize && titleBox &&
							<DragBox box={titleBox} imageSize={imageSize} origin='left center'
								onCommit={(dx, dy, scale) => update({titlePos: anchor(titleBox.left, titleBox.top + titleBox.height / 2, dx, dy), titleScale: (titleScale ?? 1) * scale})} />
						}
						{imageSize && cbarBox &&
							<DragBox box={cbarBox} imageSize={imageSize} origin='top left'
								onCommit={(dx, dy, scale) => update({cbarPos: anchor(cbarBox.left, cbarBox.top, dx, dy), cbarScale: (cbarScale ?? 1) * scale})} />
						}
					</div>
					<TextStyleSettings />
				</div>
				<div className='flex gap-2 justify-end'>
					{!bivariate && includeColorbar &&
						<Button variant='outline' className='cursor-pointer' onClick={() => { setCbarLoc(rotationOrder[(rotationOrder.indexOf(cbarLoc) + 1) % rotationOrder.length]); refresh() }}>
							Rotate colorbar
							<FaRotateLeft />
						</Button>
					}
					<Button variant='outline' className='cursor-pointer' onClick={() => { setCbarLoc(initialCbarLoc.current); update({titlePos: undefined, titleScale: undefined, cbarPos: undefined, cbarScale: undefined}) }}>
						Reset
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	)
}

export default LayoutEditor
