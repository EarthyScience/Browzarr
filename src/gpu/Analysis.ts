import { useAnalysisStore } from "@/stores/AnalysisStore";
import { useGlobalStore } from "@/stores/GlobalStore";
import { GetArray } from "@/data/zarr/GetArray";
import { ArrayMinMax, GetCurrentArray, calculateStrides } from "@/lib/helpers";
import { DataProcess } from "./webGPU";
import { CreateTexture } from "./textures";
import { resetProjection } from "./textures/ProjectionTexture";
import { usePlotStore } from "@/stores/PlotStore";
import { getValueScales } from "@/hooks";
import { createTextureData } from "@/workers/tasks/createTextureData";
import * as u from '@/gpu/tsl/utils/uniforms'
export async function Analysis(){
	const { strides, dataShape, plotOn, scalingFactors, setIsFlat, setStatus, setMainTextures, setValueScales, setScalingFactors } = useGlobalStore.getState()
    const { useTwo, variable2, analysisInfo, valueScalesOrig, analysisStore, analysisMode, analysisArray, analysisShape,
        setValueScalesOrig, setUseTwo, setAnalysisArray, setAnalysisMode, setAnalysisShape } = useAnalysisStore.getState()
    const {setPlotType} = usePlotStore.getState();
    const valueScales = getValueScales()
    if (!analysisInfo) return;
    const {operation, kernelOp, kernelShape, reverse, axis} = analysisInfo;
	if (!plotOn || !operation) return;
	// Reducing 2D data would give a 1D result, which can't be plotted
	const isReduction = !['Convolution', 'CUMSUM3D'].includes(operation);
	const inputShape = analysisMode ? analysisShape : dataShape;
	if (isReduction && inputShape.filter(size => size !== 1).length < 3) return;
	setStatus("Computing...");
	// --- Fetch second variable if needed --- //
	let var2Data: ArrayBufferView | undefined;
	if (useTwo) {
		setStatus("Fetching second variable...")
		await GetArray(variable2);
		var2Data = GetCurrentArray(analysisStore, variable2);
		setStatus("Computing...");
		if (!var2Data) {
			console.error("Failed to fetch data for the second variable.");
			setStatus(null);
			return;
		}
	}

    // --- Define Shapes --- //
	// --- Dispatch GPU computation based on the operation --- //
	const inputArray = analysisMode ? analysisArray : await GetCurrentArray(analysisStore)
	const dimInfo = analysisMode ? { shape: analysisShape, strides: calculateStrides(analysisShape) }
        : { shape: dataShape, strides };
	// ---- 3. Process and Check --- //
    const result = await DataProcess(inputArray, var2Data, dimInfo, operation, kernelOp, kernelShape, axis, reverse)
    if (!result) {
        setStatus(null);
        return;
    }
    const newArray = result.array;
    const thisShape = result.shape
    const newScalingFactor = result.scalingFactor;
    setAnalysisShape(thisShape);
    if (thisShape.length < dimInfo.shape.length) setUseTwo(false);
    // --- Value scaling logic --- //
    let minVal, maxVal;
    const needsRescale = ['Deviation', 'Linear', 'Covariance', 'CUMSUM3D'].some(op => operation.includes(op)) ||
        ['Deviation', 'Linear', 'Covariance', 'CUMSUM3D'].some(op => kernelOp?.includes(op))
    ;
    const isCorrelation = operation.includes('Correlation') || kernelOp?.includes('Correlation');
    // Correlation is unitless. Everything else keeps the load-time scaling
    setScalingFactors([isCorrelation ? 0 : (scalingFactors[0] ?? 0) + newScalingFactor])
    if (needsRescale) {
        if (!valueScalesOrig) setValueScalesOrig(valueScales);
        [minVal, maxVal] = ArrayMinMax(newArray);
    } else if (isCorrelation) {
        if (!valueScalesOrig) setValueScalesOrig(valueScales);
        [minVal, maxVal] = [-1, 1];
    } else {
        ({ minVal, maxVal } = valueScales);
    }
    setValueScales([{ minVal, maxVal }]);
    const range = (maxVal - minVal) || 1 

    const { useF16Textures } = useGlobalStore.getState()
    const { textureData } = createTextureData({
        array: newArray,
        valueScales: { minVal, maxVal: minVal + range },
        useF16: useF16Textures
    })
    const newTexture = CreateTexture(thisShape, textureData, useF16Textures)
    // --- Final state updates --- //
    setAnalysisArray(newArray);
    if (newTexture){
        u.setMapTextures(newTexture);
        setMainTextures(newTexture);
    }
    const newFlat = thisShape.length == 2
    setIsFlat(newFlat);
    setAnalysisMode(true);
    setPlotType(newFlat ? 'flat' : 'volume' );
    if (useAnalysisStore.getState().analysisDim) { // Reduced over y or x, so no longer a map
        const { isReprojected } = useGlobalStore.getState()
        resetProjection()
        useGlobalStore.setState({ isReprojected }) // Remembered for when the analysis is reset
    }
    setStatus(null);
}