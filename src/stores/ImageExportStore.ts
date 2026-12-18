import { create } from "zustand";
import * as THREE from "three";

type TextStyle = { titleSize: number, labelSize: number, tickSize: number, titleColor?: string, cbarColor?: string };

type ImageExportState = {
  exportImg: boolean;
  enableExport: boolean;
  includeBackground: boolean;
  includeColorbar: boolean;
  includeAxis: boolean;
  doubleSize: boolean;
  cbarLoc: string;
  cbarNum: number;
  useCustomRes: boolean;
  customRes: [number, number];
  hideAxisControls: boolean;
  hideAxis: boolean;
  mainTitle: string | undefined;
  cbarLabels: string[];
  cbarUnits: string[];
  animate: boolean;
  frames: number;
  frameRate: number;
  orbit: boolean;
  orbitDeg: number;
  orbitDir: boolean;
  useTime: boolean;
  timeRate: number;
  loopTime: boolean;
  keyFrameEditor: boolean;
  keyFrames: Map<number, any> | undefined;
  previewKeyFrames: boolean; // This previews the keyframes in the main view
  preview: boolean; // This exports the animation as a preview/low quality
  cameraRef: React.RefObject<THREE.Camera | null> | null
  currentFrame: number;
  previewExtent: boolean;
  exportOnLoad: boolean;
  changedStates: { visual: string[], camera: string[] };
	textStyle: TextStyle;
	previewRequest: boolean;
	previewUrl: string | undefined;
	titlePos: [number, number] | undefined;
	titleScale: number | undefined;
	cbarPos: [number, number] | undefined;
	cbarScale: number | undefined;

	setLayout: (layout: Partial<Pick<ImageExportState, 'titlePos' | 'titleScale' | 'cbarPos' | 'cbarScale'>>) => void;
	setTextStyle: (textStyle: Partial<TextStyle>) => void;
	PreviewImg: () => void;
	setPreviewUrl: (previewUrl: string | undefined) => void;
  ExportImg: () => void;
  EnableExport: () => void;
  setIncludeBackground: (includeBackground: boolean) => void;
  setIncludeColorbar: (includeColorbar: boolean) => void;
  setIncludeAxis: (includeAxis: boolean) => void;
  getIncludeAxis: () => boolean;
  setDoubleSize: (doubleSize: boolean) => void;
  setCbarLoc: (cbarLoc: string) => void;
  getCbarLoc: () => string;
  setCbarNum: (cbarNum: number) => void;
  getCbarNum: () => number;
  setUseCustomRes: (useCustomRes: boolean) => void;
  setCustomRes: (customRes: [number, number]) => void;
  getCustomRes: () => [number, number];
  setHideAxisControls: (hideAxisControls: boolean) => void;
  getHideAxisControls: () => boolean;
  setHideAxis: (hideAxis: boolean) => void;
  setMainTitle: (mainTitle: string | undefined) => void;
  setCbarLabels: (cbarLabels: string[] ) => void;
  setCbarUnits: (cbarUnits: string[]) => void;
  setAnimate: (animate: boolean) => void;
  setFrames: (frames: number) => void;
  setFrameRate: (frameRate: number) => void;
  setOrbit: (orbit: boolean) => void;
  setOrbitDeg: (orbitDeg: number) => void;
  flipOrbitDir: () => void;
  setUseTime: (useTime: boolean) => void;
  setTimeRate: (timeRate: number) => void;
  setLoopTime: (loopTime: boolean) => void;
  setKeyFrameEditor: (keyFrameEditor: boolean) => void;
  addKeyFrame: (frame:number, keyFrame: Record<number, any>) => void;
  removeKeyFrame: (frame:number) => void;
  setPreview: (preview : boolean) => void;
  PreviewKeyFrames: () => void;
  setCameraRef: (ref: React.RefObject<THREE.Camera | null>) => void
  setCurrentFrame: (currentFrame: number) => void;
  setPreviewExtent: (previewExtent: boolean) => void;
  setChangedStates: (changedStates: { visual: string[], camera: string[], }) => void;
}

export const useImageExportStore = create<ImageExportState>((set, get) => ({
  exportImg: false,
  enableExport: false,
  includeBackground: false,
  includeColorbar: true,
  doubleSize: false,
  cbarLoc: "bottom",
  cbarNum: 5,
  useCustomRes: false,
  customRes: [1920, 1080] as [number, number],
  includeAxis: true,
  hideAxisControls: false,
  hideAxis: false,
  mainTitle: undefined,
  cbarLabels: [],
  cbarUnits: [],
  animate: false,
  frames: 60,
  frameRate: 12,
  orbit: false,
  orbitDeg: 360,
  orbitDir: false,
  useTime: false,
  timeRate: 12,
  loopTime: false,
  keyFrameEditor: false,
  keyFrames: undefined,
  previewKeyFrames: false,
  preview: true,
  currentFrame: 1,
  cameraRef: null,
  previewExtent: false,
  exportOnLoad: false,
  changedStates:{ visual: [], camera: [], },
	textStyle: { titleSize: 36, labelSize: 26, tickSize: 18 },
	previewRequest: false,
	previewUrl: undefined,
	titlePos: undefined,
	titleScale: undefined,
	cbarPos: undefined,
	cbarScale: undefined,

	setLayout: (layout) => set(layout),
	setTextStyle: (textStyle) => set({ textStyle: { ...get().textStyle, ...textStyle } }),
	PreviewImg: () => set({ previewRequest: true, exportImg: !get().exportImg }),
	setPreviewUrl: (previewUrl) => {
		const oldUrl = get().previewUrl
		if (oldUrl) URL.revokeObjectURL(oldUrl)
		set({ previewUrl })
	},

  setCameraRef: (ref) => set({ cameraRef: ref }),

  ExportImg: () => set({ exportImg: !get().exportImg }),
  EnableExport: () => set({ enableExport: true }),
  setIncludeBackground: (includeBackground) => set({ includeBackground }),
  setIncludeColorbar: (includeColorbar) => set({ includeColorbar }),
  setDoubleSize: (doubleSize) => set({ doubleSize }),
  setCbarLoc: (cbarLoc) => set({ cbarLoc }),
  getCbarLoc: () => get().cbarLoc,
  setCbarNum: (cbarNum) => set({ cbarNum }),
  getCbarNum: () => get().cbarNum,
  setUseCustomRes: (useCustomRes) => set({ useCustomRes }),
  setCustomRes: (customRes) => set({ customRes }),
  getCustomRes: () => get().customRes,
  setIncludeAxis: (includeAxis) => set({ includeAxis }),
  getIncludeAxis: () => get().includeAxis,
  setHideAxisControls: (hideAxisControls) => set({ hideAxisControls }),
  getHideAxisControls: () => get().hideAxisControls,
  setHideAxis: (hideAxis) => set({ hideAxis }),
  setMainTitle: (mainTitle) => set({ mainTitle }),
  setCbarLabels: (cbarLabels) => set({ cbarLabels }),
  setCbarUnits: (cbarUnits) => set({ cbarUnits }),
  setAnimate: (animate) => set({ animate }),
  setFrames: (frames) => set({ frames }),
  setFrameRate: (frameRate) => set({ frameRate }),
  setOrbit: (orbit) => set({ orbit }),
  setOrbitDeg: (orbitDeg) => set({ orbitDeg }),
  flipOrbitDir: () => set({ orbitDir: !get().orbitDir }),
  setUseTime: (useTime) => set({ useTime }),
  setTimeRate: (timeRate) => set({ timeRate }),
  setLoopTime: (loopTime) => set({ loopTime }),
  setKeyFrameEditor: (keyFrameEditor) => set({ keyFrameEditor }),
  addKeyFrame: (frame: number, value: Record<string, any>) => {
    const currentKeyFrames = get().keyFrames || new Map();
    const newKeyFrames = new Map(currentKeyFrames);
    newKeyFrames.set(frame, value);
    set({ keyFrames: newKeyFrames });
  },
  removeKeyFrame: (frame: number) => {
    const currentKeyFrames = get().keyFrames || new Map();
    const newKeyFrames = new Map(currentKeyFrames);
    newKeyFrames.delete(frame);
    set({ keyFrames: newKeyFrames });
  },
  setPreview: (preview) => set({ preview }), // Setter for export preview
  PreviewKeyFrames: () => set({ previewKeyFrames: !get().previewKeyFrames }), // Changes state to preview keyframes in main view
  setCurrentFrame: (currentFrame) => set({ currentFrame}),
  setPreviewExtent: (previewExtent) => set({ previewExtent }),
  setChangedStates: (changedStates) => set({ changedStates })
}));