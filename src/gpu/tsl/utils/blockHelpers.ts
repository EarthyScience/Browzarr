import {
    cameraPosition, cameraProjectionMatrix, cameraWorldMatrix,
    clamp, dot, float, Fn, instanceIndex, int, max, min, mix,
    modelWorldMatrixInverse, positionGeometry, select, varying, vec2, vec4
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import * as h from './commonHelpers';
import * as u from './uniforms';

// Block height for a heightFactor of 1
const BLOCK_HEIGHT = 0.05;

export const createBlockGeometry = (width: number, depth: number) => {
    const x = width / 2;
    const z = depth / 2;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
        x, 1, z,
        x, 1, -z,
        -x, 1, -z,
        -x, 1, z,
        x, 0, z,
        x, 0, -z,
        -x, 0, z,
    ]), 3));
    geometry.setIndex([
        0, 1, 2, 0, 2, 3, // +y
        0, 4, 5, 0, 5, 1, // +x
        0, 3, 6, 0, 6, 4, // +z
    ]);
    return geometry;
}

export const orientBlock = ({ base, axes, size, heightFactor }: { base: any, axes: [any, any, any], size: any, heightFactor: any }) => {
    const [widthAxis, heightAxis, depthAxis] = axes;
    const height = heightFactor.mul(BLOCK_HEIGHT);
    const low = min(height, float(0));
    const high = max(height, float(0));
    const center = base.add(heightAxis.mul(low.add(high).mul(0.5)));

    // Orthographic view rays are parallel, so every block uses the camera's direction instead of its position
    const isOrtho = cameraProjectionMatrix.element(int(3)).w.equal(1);
    const localCamera = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
    const localDirection = modelWorldMatrixInverse.mul(vec4(cameraWorldMatrix.element(int(2)).xyz, 0)).xyz;
    const toCamera = select(isOrtho, localDirection, localCamera.sub(center)).toVar();

    const facing = (axis: any) => select(dot(toCamera, axis).lessThan(0), float(-1), float(1));
    const corner = positionGeometry;
    const offset = vec2(
        corner.x.mul(facing(widthAxis)),
        corner.z.mul(facing(depthAxis)),
    ).mul(size).toVar();
    const top = select(dot(toCamera, heightAxis).lessThan(0), corner.y.oneMinus(), corner.y);

    const position = base
        .add(widthAxis.mul(offset.x))
        .add(heightAxis.mul(mix(low, high, top)))
        .add(depthAxis.mul(offset.y));
    return { position, offset };
}

// Center UV of this instance's cell in the displacement grid
export const instanceUV = Fn(() => {
    const resolution = u.displacementResolution;
    const px = instanceIndex.mod(resolution.x);
    const py = instanceIndex.div(resolution.x).mod(resolution.y);
    return vec2(
        px.toFloat().add(0.5),
        py.toFloat().add(0.5)
    ).div(resolution)
})

// Sample for a block. hidden covers NaNs and values outside the threshold. colorIn is what the fragment stage receives: vec2(first, second), unswapped for bivariate
export const sampleBlock = (uv: any) => {
    const { localCoord, textureIdx } = h.getLocalCoord(uv);
    const block = (strength: any, isNan: any, colorIn: any) => ({
        hidden: strength.greaterThan(u.threshold.y).or(strength.lessThan(u.threshold.x)).or(isNan),
        heightFactor: strength.sub(u.displaceZero).mul(u.displacement),
        colorIn,
    });
    if (u.bivariate.value){
        const raw = h.sample2(localCoord, textureIdx);
        // For some reason select and Ifs don't work as expected on vertex/varying. Mix works though
        return block(mix(raw.r, raw.g, u.bivariateSelection), h.isNanVal(raw.r).or(h.isNanVal(raw.g)), varying(raw, 'vBivar'));
    }
    const rescaled = h.rescaler(h.sample1(localCoord, textureIdx).toVar());
    const strength = clamp(rescaled.mul(u.cScale).add(u.cOffset), 0.0, 0.995);
    return block(strength, h.isNanVal(rescaled), vec2(varying(strength, 'vStrength'), float(0)));
}

// Fragment-stage block height at any UV, for shadows. Hidden blocks have no height. toDataUV fills in dataUV and maskUV, and returns validity
export const blockHeight = (uv: any, toDataUV: (cellUV: any) => { dataUV: any, maskUV: any, valid: any }) => {
    const cellUV = uv.mul(u.displacementResolution).floor().add(0.5).div(u.displacementResolution).toVar();
    const { dataUV, maskUV, valid } = toDataUV(cellUV);
    const { hidden, heightFactor } = sampleBlock(dataUV);
    const visible = h.inUnitSquare(uv).and(valid).and(hidden.not()).and(h.maskOut(maskUV).not());
    return select(visible, heightFactor.mul(BLOCK_HEIGHT), float(0));
}

export const instanceColor = Fn(([strengths] : [any])=>{
   if (u.bivariate.value){
        const biCol = h.colorMixer( strengths.x, strengths.y ).toVar();
        return vec4(biCol.rgb, 1)
    } else{
        const color = u.cmap.sample(vec2(strengths.x, 0.5))
        return vec4(color.rgb, 1)
    }
})
