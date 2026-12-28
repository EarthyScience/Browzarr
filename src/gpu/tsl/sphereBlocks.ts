import {
    any, bool, cos, cross, Fn, fract, greaterThan, If,
    normalize, positionWorld, select, sin, texture,
    varying, vec2, vec3, vec4
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import * as h from './utils/commonHelpers';
import * as u from './utils/uniforms';
import { blockHeight, instanceColor, instanceUV, orientBlock, sampleBlock } from './utils/blockHelpers';
import { lit, marchShadow, meshNDotL } from './utils/lighting';

const giveLonLat = Fn(([inUV] : [any])=>{
    const longitude = inUV.x.mul( u.lonBounds.y.sub( u.lonBounds.x ) ).add( u.lonBounds.x );
	const latitude = inUV.y.mul( u.latBounds.y.sub( u.latBounds.x ) ).add( u.latBounds.x );
	longitude.assign( longitude.negate() );
	return vec2( longitude, latitude );
})

const givePosition = Fn(([lonlat] : [any])=>{
    const longitude = lonlat.x;
	const latitude = lonlat.y;
	// Convert to Cartesian coordinates
	const cosLat =  cos( latitude ).toVar();
	const x = cosLat.mul( cos( longitude ) );
	const y = sin( latitude );
	const z = cosLat.mul( sin( longitude ) );
	return vec4( x, y, z, cosLat );
})

// Same result as h.giveMaskUV, without going through the sphere position. giveLonLat negates longitude, so undo that
const lonLatToMaskUV = (lonlat: any) => vec2(
    fract(lonlat.x.negate().div(2 * Math.PI).add(0.5)),
    lonlat.y.div(Math.PI).add(0.5),
)

// Width, height and depth axes of a block. normal must be unit length
const getAxes = (normal: any): [any, any, any] => {
    const tangent = normalize(cross(vec3(0, 1, 0), normal)).toVar();
    const bitangent = cross(normal, tangent).toVar();
    return [tangent, normal, bitangent]
}

export function createSphereBlocksMaterial(){
    const thisUV = instanceUV()

    const material = new THREE.NodeMaterial();
    material.depthWrite = true;
    material.depthTest = true;
    material.side = THREE.DoubleSide;

    // --- VERTEX --- //
    const lonlat = giveLonLat(thisUV).toVar();
    const position = givePosition(lonlat).toVar();
    const newV = select(u.reproject, texture(u.remapTexture, h.realCoords(thisUV.xy)), thisUV);
    const {hidden, heightFactor, colorIn} = sampleBlock(newV.toVar().xy);
    const {position: newPos} = orientBlock({
        base: position.xyz,
        axes: getAxes(position.xyz),
        size: vec2(position.w.mul(u.widthFactor), u.vertFactor),
        heightFactor,
    });
    // The UV must be a variable declared before maskOut's If. Otherwise lonlat is first emitted inside that branch, and is unset when no mask is used
    const masked = Fn(() => h.maskOut(lonLatToMaskUV(lonlat).toVar()))()
    material.positionNode = select(hidden.or(masked), vec3(0), newPos);

    // --- Frag --- //
    // Only build the mask UV when borders are on
    const borderHit = Fn(() => {
        const hit = bool(false).toVar();
        If(u.useBorderTexture, () => { hit.assign(h.isBorder(h.giveMaskUV(positionWorld))); });
        return hit;
    })();
    const nDotL = meshNDotL();
    // Cells widen with height but blocks don't, so a block's own sides sit inside its cell. Skip that cell or it shadows itself
    const ownUV = varying(thisUV);
    const isOtherCell = (cellUV: any) => any(greaterThan(cellUV.sub(ownUV).abs().mul(u.displacementResolution), vec2(0.5)));
    const visibility = marchShadow(nDotL, p => p.length().lessThan(blockHeight(h.giveUV(p).toVar(), cellUV => ({
        dataUV: select(u.reproject, texture(u.remapTexture, h.realCoords(cellUV)).rg, cellUV),
        maskUV: lonLatToMaskUV(giveLonLat(cellUV)).toVar(),
        valid: isOtherCell(cellUV),
    })).add(1)));
    material.colorNode = lit(select(borderHit, vec4(u.borderColor, 1), instanceColor(colorIn)), nDotL, visibility);
    return material;
}
