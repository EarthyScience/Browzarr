import { useGlobalStore } from '@/stores/GlobalStore'
import React, { useEffect, useMemo, useState } from 'react'
import { useShallow } from 'zustand/shallow'
import { VariableCombo } from './VariableCombo'
import { AttributesBadge } from './Helpers'
import { Switch, Hider } from '@/components/ui'
import { GetAttributes } from '@/data/zarr/ZarrLoaderLRU'

const sameShape = (mainShape: number[], newShape: number[]): boolean =>{
    return mainShape.every((val, idx) => val === newShape[idx])
}

interface SecondProps{
    dataShape: number[];
    isBivariate: boolean;
    setIsBivariate: React.Dispatch<React.SetStateAction<boolean>>
}

export const SecondVariable = ({dataShape, isBivariate, setIsBivariate} : SecondProps) => {
    const { variable, variable2, zMeta, shareScale, setVariable2 } = useGlobalStore(useShallow(s => ({
        variable: s.variable, variable2: s.variable2, zMeta: s.zMeta, shareScale: s.shareScale, setVariable2: s.setVariable2
    })))
    const [metadata, setMetadata] = useState<Record<string, any> | undefined>(undefined);
    const setShareScale = (newVal: boolean) => useGlobalStore.setState({ shareScale: newVal})
    
	const variables = useMemo(() => (zMeta ?? [])
		.map(val => val as {shape: number[], name: string})
		.filter(({shape, name}) => shape && name && name !== variable && sameShape(dataShape, shape))
		.map(({name}) => name), [zMeta, variable, dataShape])

	const updateVariable = (e: string) => {
		if (e && variables.includes(e)) setVariable2(e)
	}

	useEffect(()=>{
		if (variable2) GetAttributes(variable2).then(setMetadata)
	},[variable2])

    return (
        <>
        <Hider show={isBivariate}>
            <div className="flex items-center justify-between gap-2">
                <VariableCombo variables={variables} initValue={variable2} setVariable={updateVariable} />
				<AttributesBadge metadata={metadata} />
            </div>
        </Hider>
        <div className={isBivariate ? 'grid grid-cols-2 gap-x-2' : ''}>
            <div className={`grid grid-cols-[auto_40px]`} style={{display: isBivariate ? '' : 'none'}}>
                <label htmlFor="shareScale">Share Scale</label>
                <Switch id="shareScale" defaultChecked={shareScale} onCheckedChange={e => setShareScale(e)}/>
            </div>
            <div className={`grid grid-cols-[auto_40px]`}>
                <label htmlFor="isBivariate">Bivariate Plot</label>
                <Switch id="isBivariate" defaultChecked={isBivariate} onCheckedChange={e => setIsBivariate(e)}/>
            </div>
        </div>
        
        </>
    )
}

