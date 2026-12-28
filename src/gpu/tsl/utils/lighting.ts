import {
    Break, cameraViewMatrix, cameraWorldMatrix, cross, dot, float, Fn, If, Loop, max, mix,
    modelWorldMatrixInverse, positionLocal, positionView, positionViewDirection, select, vec3, vec4
} from 'three/tsl';
import * as u from './uniforms';

const SHADOW_STEPS = 32;

// World space direction to the sun. The camera looks down its own -z, so +z points back at the viewer
const sunWorld = () => select(u.cameraAsSun, cameraWorldMatrix.mul(vec4(0, 0, 1, 0)).xyz, u.sunDir);

// Sun direction in the mesh's local space, where shadow rays are marched
export const sunLocal = () => modelWorldMatrixInverse.mul(vec4(sunWorld(), 0)).xyz;

export const lit = (color: any, nDotL: any, visibility: any = float(1)) => {
    const direct = max(nDotL, 0).mul(visibility);
    const shade = mix(vec3(u.worldColor), vec3(1), direct); // Fully lit surfaces keep their colormap color
    return vec4(color.rgb.mul(select(u.useLighting, shade, vec3(1))), color.a);
};

// N.L from the rendered surface itself, so it stays correct after displacement
export const meshNDotL = () => {
    const normal = cross(positionView.dFdx(), positionView.dFdy()).normalize().toVar();
    const facing = select(dot(normal, positionViewDirection).lessThan(0), float(-1), float(1));
    return dot(normal, cameraViewMatrix.mul(vec4(sunWorld(), 0)).xyz).mul(facing);
};

// 0 when the data blocks the way to the sun, else 1. isBelow tells whether a local position is under the data surface
export const marchShadow = (nDotL: any, isBelow: (p: any) => any) => Fn(() => {
    const visibility = float(1).toVar();
    If(u.useLighting.and(u.useShadows).and(nDotL.greaterThan(0)), () => { // Faces turned away from the sun are already dark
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
