import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { flattenOrientation, getOrientationMatrix, IDENTITY_ORIENTATION, mirror, quarterTurn, type Orientation } from '../lib/plotTransform';

const turn = (x: number, z: number) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x * Math.PI / 2, 0, z * Math.PI / 2));

// Every button, with the display-space matrix it should apply
const clicks: [(o: Orientation) => Orientation, THREE.Matrix4][] = [
    [o => quarterTurn(o, 1, 2), turn(1, 0)],
    [o => quarterTurn(o, 2, 1), turn(-1, 0)],
    [o => quarterTurn(o, 0, 1), turn(0, 1)],
    [o => quarterTurn(o, 1, 0), turn(0, -1)],
    [o => mirror(o, 0), new THREE.Matrix4().makeScale(-1, 1, 1)],
    [o => mirror(o, 1), new THREE.Matrix4().makeScale(1, -1, 1)],
    [o => mirror(o, 2), new THREE.Matrix4().makeScale(1, 1, -1)],
];

const toInts = (matrix: THREE.Matrix4) => matrix.elements.map(v => Math.round(v) + 0); // + 0 turns -0 into 0

describe('plot orientation', () => {
    it('applies every click along the displayed axes and reaches all 48 orientations', () => {
        const seen = new Map([[JSON.stringify(IDENTITY_ORIENTATION), IDENTITY_ORIENTATION]]);
        for (const orientation of seen.values()) { // Also visits entries added while looping
            for (const [click, matrix] of clicks) {
                const next = click(orientation);
                expect(toInts(getOrientationMatrix(next)))
                    .toEqual(toInts(matrix.clone().multiply(getOrientationMatrix(orientation))));
                seen.set(JSON.stringify(next), next);
            }
        }
        expect(seen.size).toBe(48);
    });

    it('keeps flat plots in their plane', () => {
        const turned = quarterTurn(IDENTITY_ORIENTATION, 1, 0);
        expect(flattenOrientation(mirror(turned, 2))).toEqual(turned);
        expect(flattenOrientation(quarterTurn(turned, 1, 2))).toEqual(IDENTITY_ORIENTATION);
    });
});
