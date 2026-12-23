import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { getDisplayAxes, getGroupProps } from '../lib/plotTransform';

describe('getDisplayAxes', () => {
    it('matches the scene-graph transform for every combination', () => {
        for (let i = 0; i < 128; i++) {
            const transform = {
                rotateX: (i & 3) - 1, // Includes negative turns
                rotateZ: ((i >> 2) & 3) - 1,
                mirrorX: Boolean(i & 16),
                mirrorY: Boolean(i & 32),
                mirrorZ: Boolean(i & 64),
            };
            const { scale, rotation } = getGroupProps(transform);
            const matrix = new THREE.Matrix4().makeScale(...scale)
                .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)));
            const data = [1, 2, 3];
            const expected = new THREE.Vector3(1, 2, 3).applyMatrix4(matrix).toArray().map(Math.round);
            const actual = getDisplayAxes(transform).map(({ source, reversed }) => reversed ? -data[source] : data[source]);
            expect(actual, JSON.stringify(transform)).toEqual(expected);
        }
    });
});
