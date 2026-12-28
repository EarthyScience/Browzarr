import {
    Break, cameraProjectionMatrix, cameraViewMatrix, cameraWorldMatrix, cross, dot, float, Fn, If, int, Loop, max, mix,
    modelWorldMatrixInverse, positionLocal, positionView, select, vec3, vec4
} from 'three/tsl';
import * as u from './uniforms';

const SHADOW_STEPS = 32;

export const isOrtho = () => cameraProjectionMatrix.element(int(3)).w.equal(1);

const viewerView = () => select(isOrtho(), vec3(0, 0, 1), positionView.negate().normalize());
const viewerLocal = () => modelWorldMatrixInverse.mul(vec4(cameraWorldMatrix.mul(vec4(viewerView(), 0)).xyz, 0)).xyz.normalize();

export const sunLocal = (toViewer: any = viewerLocal()) => select(u.cameraAsSun, toViewer, modelWorldMatrixInverse.mul(vec4(u.sunDir, 0)).xyz);

// cameraSun only casts shadows the camera can't see. Disable during this
export const castsShadows = () => u.useShadows.and(u.cameraAsSun.not());

export const lit = (color: any, nDotL: any, visibility: any = float(1)) => {
    const direct = max(nDotL, 0).mul(visibility).mul(u.sunStrength);
    const shade = mix(vec3(u.worldColor), vec3(1), direct); // Fully lit surfaces keep their colormap color at strength 1, and go brighter above it
    return vec4(color.rgb.mul(select(u.useLighting, shade, vec3(1))), color.a);
};

// N.L from the rendered surface itself, so it stays correct after displacement
export const meshNDotL = () => {
    const normal = cross(positionView.dFdx(), positionView.dFdy()).normalize().toVar();
    const toViewer = viewerView().toVar();
    const facing = select(dot(normal, toViewer).lessThan(0), float(-1), float(1));
    const toSun = select(u.cameraAsSun, toViewer, cameraViewMatrix.mul(vec4(u.sunDir, 0)).xyz);
    return dot(normal, toSun).mul(facing);
};

// crossesBase is an exact test along the whole ray, for thin data the steps could jump over
export const marchShadow = (nDotL: any, isInside: (p: any) => any, crossesBase?: (dir: any) => any) => Fn(() => {
    const visibility = float(1).toVar();
    If(u.useLighting.and(castsShadows()).and(nDotL.greaterThan(0)), () => { // Faces turned away from the sun are already dark
        const dir = sunLocal().toVar();
        if (crossesBase) If(crossesBase(dir), () => { visibility.assign(0); });
        Loop(SHADOW_STEPS, ({ i }: { i: any }) => {
            If(visibility.equal(0), () => { Break(); });
            const t = float(i).add(1).div(SHADOW_STEPS); // Squared below, so steps are densest near the surface
            If(isInside(positionLocal.add(dir.mul(t.mul(t))).toVar()), () => {
                visibility.assign(0);
                Break();
            });
        });
    });
    return visibility;
})();
