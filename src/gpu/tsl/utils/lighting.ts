import {
    Break, cameraViewMatrix, cross, dot, float, Fn, If, Loop, max,
    modelWorldMatrixInverse, positionLocal, positionView, positionViewDirection, select, vec4
} from 'three/tsl';
import * as u from './uniforms';

const AMBIENT = 0.35;
const SHADOW_STEPS = 32;

// Sun direction in the mesh's local space, where shadow rays are marched
export const sunLocal = () => modelWorldMatrixInverse.mul(vec4(u.sunDir, 0)).xyz;

export const lit = (color: any, nDotL: any, visibility: any = float(1)) => {
    const shade = max(nDotL, 0).mul(visibility).mul(1 - AMBIENT).add(AMBIENT);
    return vec4(color.rgb.mul(select(u.useLighting, shade, float(1))), color.a);
};

// N.L from the rendered surface itself, so it stays correct after displacement
export const meshNDotL = () => {
    const normal = cross(positionView.dFdx(), positionView.dFdy()).normalize().toVar();
    const facing = select(dot(normal, positionViewDirection).lessThan(0), float(-1), float(1));
    return dot(normal, cameraViewMatrix.mul(vec4(u.sunDir, 0)).xyz).mul(facing);
};

// 0 when the data blocks the way to the sun, else 1. isBelow tells whether a local position is under the data surface
export const marchShadow = (isBelow: (p: any) => any) => Fn(() => {
    const visibility = float(1).toVar();
    If(u.useLighting.and(u.useShadows), () => {
        const dir = sunLocal().toVar();
        Loop(SHADOW_STEPS, ({ i }: { i: any }) => {
            const t = float(i).add(1).div(SHADOW_STEPS); // Squared below, so steps are densest near the surface
            If(isBelow(positionLocal.add(dir.mul(t.mul(t))).toVar()), () => {
                visibility.assign(0);
                Break();
            });
        });
    });
    return visibility;
})();
