import type { PlotTransform } from '@/stores/PlotTransformStore';

/** Which data axis (0 = x, 1 = y, 2 = z) lies along a displayed axis, and whether it runs backwards */
export type DisplayAxis = { source: 0 | 1 | 2; reversed: boolean };

const mod = (a: number, b: number) => ((a % b) + b) % b; // JS % keeps the sign of a

// The scene-graph form of a transform. getDisplayAxes must describe the same operation
export const getGroupProps = ({ rotateX, rotateZ, mirrorX, mirrorY, mirrorZ }: PlotTransform) => ({
    scale: [mirrorX ? -1 : 1, mirrorY ? -1 : 1, mirrorZ ? -1 : 1] as [number, number, number],
    rotation: [rotateX * Math.PI / 2, 0, -rotateZ * Math.PI / 2] as [number, number, number],
});

/** Data axes along the displayed x, y and z after rotating about Z, then X, then mirroring */
export const getDisplayAxes = ({ rotateX, rotateZ, mirrorX, mirrorY, mirrorZ }: PlotTransform): [DisplayAxis, DisplayAxis, DisplayAxis] => {
    const axes: [DisplayAxis, DisplayAxis, DisplayAxis] = [
        { source: 0, reversed: false },
        { source: 1, reversed: false },
        { source: 2, reversed: false },
    ];
    const flip = ({ source, reversed }: DisplayAxis): DisplayAxis => ({ source, reversed: !reversed });
    // Counter-clockwise quarter turns: a = -b, b = a
    const rotate = (a: number, b: number, turns: number) => {
        for (let i = 0; i < mod(turns, 4); i++) [axes[a], axes[b]] = [flip(axes[b]), axes[a]];
    };
    rotate(0, 1, -rotateZ); // Clockwise from the front, like its icon
    rotate(1, 2, rotateX);
    [mirrorX, mirrorY, mirrorZ].forEach((mirrored, i) => { if (mirrored) axes[i] = flip(axes[i]) });
    return axes;
};
