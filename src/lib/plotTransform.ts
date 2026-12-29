import * as THREE from 'three';

/** Which data axis (0 = x, 1 = y, 2 = z) lies along a displayed axis, and whether it runs backwards */
export type DisplayAxis = { source: 0 | 1 | 2; reversed: boolean };

export type Orientation = [DisplayAxis, DisplayAxis, DisplayAxis];

export const AXIS_COLORS = ['#e53935', '#43a047', '#1e88e5'] as const;

export const IDENTITY_ORIENTATION: Orientation = [
    { source: 0, reversed: false },
    { source: 1, reversed: false },
    { source: 2, reversed: false },
];

export const flip = ({ source, reversed }: DisplayAxis): DisplayAxis => ({ source, reversed: !reversed });

export const quarterTurn = (orientation: Orientation, from: 0 | 1 | 2, to: 0 | 1 | 2): Orientation => {
    const next: Orientation = [...orientation];
    next[from] = flip(orientation[to]);
    next[to] = orientation[from];
    return next;
};

export const mirror = (orientation: Orientation, axis: 0 | 1 | 2): Orientation => {
    const next: Orientation = [...orientation];
    next[axis] = flip(orientation[axis]);
    return next;
};

export const getOrientationMatrix = (orientation: Orientation) => {
    const rows = orientation.flatMap(({ source, reversed }) =>
        [0, 1, 2, 3].map(column => column === source ? (reversed ? -1 : 1) : 0));
    return new THREE.Matrix4().fromArray([...rows, 0, 0, 0, 1]).transpose(); // fromArray reads columns
};
