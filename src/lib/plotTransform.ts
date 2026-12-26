import * as THREE from 'three';

/** Which data axis (0 = x, 1 = y, 2 = z) lies along a displayed axis, and whether it runs backwards */
export type DisplayAxis = { source: 0 | 1 | 2; reversed: boolean };

/** The data axes along the displayed x, y and z */
export type Orientation = [DisplayAxis, DisplayAxis, DisplayAxis];

export const IDENTITY_ORIENTATION: Orientation = [
    { source: 0, reversed: false },
    { source: 1, reversed: false },
    { source: 2, reversed: false },
];

const flip = ({ source, reversed }: DisplayAxis): DisplayAxis => ({ source, reversed: !reversed });

/** Turns the plot a quarter, moving displayed axis `from` onto displayed axis `to` */
export const quarterTurn = (orientation: Orientation, from: 0 | 1 | 2, to: 0 | 1 | 2): Orientation => {
    const next: Orientation = [...orientation];
    next[from] = flip(orientation[to]);
    next[to] = orientation[from];
    return next;
};

/** Mirrors the plot along a displayed axis */
export const mirror = (orientation: Orientation, axis: 0 | 1 | 2): Orientation => {
    const next: Orientation = [...orientation];
    next[axis] = flip(orientation[axis]);
    return next;
};

/** A flat plot can only be transformed within its own plane, so it ignores depth and anything that tips it over */
export const flattenOrientation = (orientation: Orientation): Orientation =>
    orientation[2].source === 2 ? [orientation[0], orientation[1], IDENTITY_ORIENTATION[2]] : IDENTITY_ORIENTATION;

/** Matrix taking data space to display space */
export const getOrientationMatrix = (orientation: Orientation) => {
    const rows = orientation.flatMap(({ source, reversed }) =>
        [0, 1, 2, 3].map(column => column === source ? (reversed ? -1 : 1) : 0));
    return new THREE.Matrix4().fromArray([...rows, 0, 0, 0, 1]).transpose(); // fromArray reads columns
};
