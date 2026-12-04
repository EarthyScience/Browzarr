import React, {useEffect, useRef, useState} from 'react'
import { Button, Input } from '@/components/ui'
import { glslValidator } from '@/lib/glslValidator'
import { wgslValidator } from '@/lib/wgslValidator'
import { QuickTip } from '../widgets/QuickTip'
import { useErrorStore } from '@/stores/ErrorStore'
import { useShallow } from 'zustand/shallow'
import { usePlotStore } from '@/stores/PlotStore'
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover"
import { useGlobalStore } from '@/stores/GlobalStore'
import { compileShaderExpression } from '@/lib/shaderToJs'
import { Loader2 } from 'lucide-react'
import { toggleTextureBitDepth } from '@/gpu/textures'
import { detectGpuBackend } from './WebGPUPlacard'
const sharedFunctions = [
	'abs(x)', 'sign(x)', 'sqrt(x)',
	'min(x, y)', 'max(x, y)', 'clamp(x, a, b)',
	'log(x)', 'log2(x)',  'exp(x)', 'exp2(x)', 'pow(x, y)',
	'floor(x)', 'ceil(x)', 'fract(x)', 'round(x)', 'trunc(x)',
	'mix(a, b, t)', 'step(edge, x)', 'smoothstep(a, b, x)',
	'sin(x)', 'cos(x)', 'tan(x)', 'asin(x)', 'acos(x)', 'atan(x)',
	'sinh(x)', 'cosh(x)', 'tanh(x)', 'radians(x)', 'degrees(x)',
]
const glslFunctions = [
	'mod(x, y)', 'atan(y, x)', 'inversesqrt(x)', 'float(x)', 'int(x)',
]
const wgslFunctions = [
	'atan2(y, x)', 'inverseSqrt(x)', 'saturate(x)', 'f32(x)', 'i32(x)', 'u32(x)',
]

const ColorAdjuster = () => {
    const customShader = useRef('');
	const {setError, setCustomError} = useErrorStore(useShallow(s => ({
		setError: s.setError, setCustomError: s.setCustomError
	})))
	const colorScale = usePlotStore(s => s.colorScale)
	const useF16Textures = useGlobalStore(s => s.useF16Textures)
	const [showLoader, setShowLoader] = useState(false)
	const [isWGSL,setIsWGSL] = useState(true)
	const handleShader = async () =>{
		const shader = customShader.current
		if (shader.length == 0){
			usePlotStore.setState({colorScale:undefined});
			return;
		}
		const {ok, log} = isWGSL ? await wgslValidator(shader) : glslValidator(shader)
		if (!ok){
			setError('glsl')
			if (!log) return;
			if (isWGSL) { setCustomError(log); return }
			const thirdIdx = log.indexOf(":", log.indexOf(":", log.indexOf(":") + 1) + 1) // The error starts with the code location in the boilerplate. This starts after that
			setCustomError(log.slice(thirdIdx+1, log.length-2))
			return
		}
		const glslString = `${shader}`
		usePlotStore.setState({colorScale:glslString})
		useGlobalStore.setState({transferFunc: compileShaderExpression(glslString)})
	}
	useEffect(()=>{
		detectGpuBackend().then(e=>setIsWGSL(e == 'webgpu'))
	},[])
	const theseHelpers = isWGSL ? wgslFunctions : glslFunctions;
	const helperFunctions = [...sharedFunctions, ...theseHelpers]
	return (
		<div className='grid gap-2'>
			{colorScale 
			? <div className='flex items-center gap-2'>
				<p className='mb-0!'>Current operation: {colorScale}</p>
				<Button size='sm' variant='outline' onClick={()=>usePlotStore.setState({colorScale:undefined})}>Reset</Button>
			</div>
			: <p>Apply an operation to the current plot</p>
			}
			<Input type='string' placeholder='e.g; abs(x)'
				onChange={e=>customShader.current = e.target.value}
			/>
			<div className='flex pt-2 '>
				<Button
				className='flex-grow'
					variant='pink'
					onClick={handleShader}
				>
					Apply Operation
				</Button>
				<Popover>
					<PopoverTrigger asChild>
						<Button variant='secondary'>
							<b>?</b>
						</Button>
					</PopoverTrigger>
					<PopoverContent>
						<p>Along with general arithmetic operations. The following globals can also be used:</p>
						<ul className='grid grid-cols-2 !list-none bg-[var(--background-modal)] rounded-lg border-solid border-2'>
							{helperFunctions.map((fn)=> (
								<li key={fn} className='font-mono '>{fn}</li>
							))}
						</ul>
						<p className='warn-box text-center'>Always use <b>FLOAT</b> <br/>
							<s>50</s> → <b>50.0</b>
						</p>
					</PopoverContent>
				</Popover>
			</div>
			<QuickTip  message={
				<div>
					By default, Browzarr uses <span className='font-mono'>8-bit</span> textures
					to save memory.<br/>
					Switching to <span className='font-mono'>16-bit</span> provides
					greater granularity for high variability datasets.
				</div>
			}>
				<div className='flex items-center'>
					<Button variant='pink'
						className='flex grow'
						disabled={showLoader}
						onClick={async () =>{ setShowLoader(true); await toggleTextureBitDepth(); setShowLoader(false)}}
					>
					Use <span className='font-mono'>{useF16Textures ? '8-bit' : '16-bit'}</span> textures
					</Button>
					{showLoader && <Loader2 className='w-4 h-4 animate-spin mr-2' />}
				</div>
			</QuickTip>
			
			
		</div>
	)
}

export const functionInjector = (shader:string, colorScale: string | undefined) => {
	if (!colorScale) return shader;
	const functionText = `
		denorm(x);
		${colorScale}
		norm(x);
	`
	return shader.replace('//LOGIC' , functionText)
}



export default ColorAdjuster
