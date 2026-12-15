import {
    clamp,
    float, Fn, fract, If, instanceIndex, int,
    ivec3, min, select, texture, uint,
    userData, varying, vec2, vec3, vec4
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import * as h from './utils/commonHelpers';
import * as u from './utils/uniforms';

const GLOBAL_SCALE = 1/500

export function createPointMaterial(bivariate: boolean){
    const depth = uint( u.pointShape.x );
    const height = uint( u.pointShape.y );
    const width = uint( u.pointShape.z ).toVar();
    const aspect = u.volumeScale.y.div(u.volumeScale.x)
    const timeAspect = depth.toFloat().div(width)
    const offset = userData('offset', 'int')
    const globalIndex = instanceIndex.add(offset)
	const voxel = ivec3(
		int(globalIndex.mod(width)),
		int(globalIndex.div(width).mod(height)),
		int(globalIndex.div(height.mul(width)))
	).toVar()
    const thisUV = vec2().toVar();
	const texCoord = Fn(() => {
		const norm = vec3(voxel).div(vec3(width.sub(1), height.sub(1), depth.sub(1))).toVar()
        thisUV.assign(norm.xy);
		const xy = select(u.remapBorders, h.reprojectUV(norm.xy), select(u.reproject, texture(u.remapTexture, norm.xy).rg, norm.xy))
		return vec3(xy, fract(norm.z.sub(u.animateProg)));
	})()
    const positon = Fn(()=>{
        const px = texCoord.x.sub(0.5).mul(2)
        const py = texCoord.y.sub(0.5).mul(2).mul(aspect)
        const pz = texCoord.z.sub(0.5).mul(2).mul(timeAspect)
        const scale = width.toFloat().mul(GLOBAL_SCALE)
        return vec3(px, py, pz).mul(scale);
    })()
	const texel = Fn(() => {
		const depths = ivec3(u.textureDepths)
		const chunkSize = ivec3(u.pointShape.zyx).div(depths)
		const chunkIdx = min(voxel.div(chunkSize), depths.sub(1))
		const localCoord = voxel.sub(chunkIdx.mul(chunkSize))
		const textureIdx = chunkIdx.z.mul(depths.y.mul(depths.x)).add(chunkIdx.y.mul(depths.x)).add(chunkIdx.x)
		return h.loadMap(localCoord, textureIdx)
	})().toVar()

	const rawValue = (bivariate ? select(u.bivariateSelection.equal(0), texel.r, texel.g) : texel.r).toVar(); // The value used for scaling the points
	// Vertex stage only: instanceIndex doesn't exist in the fragment, so anything colorNode needs goes through a varying
	const isNaN = select(u.bivariate, h.isNanVal(texel.r).or(h.isNanVal(texel.g)), h.isNanVal(rawValue)).toVar();
	const biValues = varying(texel.rg)
    const rescaled = h.rescaler(rawValue);
    const cullValues = varying(clamp(rescaled.mul(u.cScale).add(u.cOffset), 0.0, 0.995))
    const spriteValue = varying(rescaled)
    const spriteCoord = texCoord.mul(2).sub(1) // [-1, 1] to match raw x/y/zRange
    const pointColor = Fn(()=>{
        const color = vec3(0);
        If(u.bivariate, ()=>{
			color.assign(h.colorMixer(biValues.x, biValues.y))
        }).Else(()=>{
            const remapped = spriteValue.mul( u.cScale ).toVar();
            remapped.assign( min( remapped.add( u.cOffset ), 0.995 ) );
            color.assign(u.cmap.sample(vec2(remapped,0.5)).rgb)
        })
        return color;
    })()
    
    const pointScaler = Fn(()=>{
        const pointScale = u.pointSize.toVar()
        const p = spriteCoord;
        const multiplier = float(0.01);
        pointScale.mulAssign(multiplier)
        If(u.scaleByVal, ()=>{
            const strength = spriteValue.pow(u.scaleIntensity);
            pointScale.mulAssign(strength)
        })
        const outOfBounds = p.x.greaterThan(u.flatBounds.x.negate())
                .or(p.x.lessThan(u.flatBounds.y.negate()))
                .or(p.z.negate().greaterThan(u.flatBounds.z.negate()))
                .or(p.z.negate().lessThan(u.flatBounds.w.negate()))
                .or(p.y.lessThan(u.vertBounds.x))
                .or(p.y.greaterThan(u.vertBounds.y))
                .or(cullValues.greaterThan(u.threshold.y))
                .or(cullValues.lessThan(u.threshold.x))
                .or(isNaN)
                .or(h.maskOut(thisUV))
        If(outOfBounds, ()=>{
            pointScale.assign(0)
        })
        return vec2(pointScale)
    })
    const material = new THREE.SpriteNodeMaterial()
    material.positionNode = positon.mul(vec3(1,1,u.timeScale))
    material.scaleNode = pointScaler()
    material.colorNode = vec4(pointColor, 1);

    return material
}