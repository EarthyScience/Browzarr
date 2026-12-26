import * as u from './utils/uniforms'
import * as h from './utils/commonHelpers';
import * as THREE from 'three/webgpu'
import { Fn, normalize, vec4, If, float,
    fract, select, cos, positionGeometry,
    texture} from 'three/tsl';
import { lit, meshNDotL } from './utils/lighting';

const maskAndBorder = Fn( () => {
    const result = vec4( 0, 0, 0, - 1 ).toVar( 'maskResult' );
    If( u.maskValue.notEqual( 0 ).or( u.useBorderTexture ), () => {
        const maskUV = h.giveMaskUV( positionGeometry );
        If( u.is360, () => {
            maskUV.x.assign( fract( maskUV.x ) );
        });
        If( u.maskValue.notEqual( 0 ), () => {
            //@ts-ignore level does exist on this node
            const mask = u.maskTexture.sample( maskUV ).level(0).r;
            const cond = select( u.maskValue.equal( 1 ), mask.lessThan( 0.5 ), mask.greaterThanEqual( 0.5 ) );
            If( cond, () => {
                result.assign( vec4( u.nanColor, 1. ) );
                result.a.assign( u.nanAlpha );
            });
        })
        If(u.useBorderTexture, () => {
            //@ts-ignore level does exist on this node
            const borderDist = u.borderTexture.sample( maskUV ).level(0).r;
            const latFac = cos( maskUV.y );
            If( borderDist.lessThanEqual( u.borderWidth.mul( latFac ) ), () => {
                result.assign( vec4( u.borderColor, 1.0 ) );
            });
        });
    } );
    return result;
});

const sphereColor = Fn( () => {
    const Color = vec4( 1,0,0,1 ).toVar( 'Color' );
    const aPosition = positionGeometry.toVar('aPosition');
    const sampleCoord = h.giveUV(aPosition).toVar('sampleCoord');
    If( h.inUnitSquare( sampleCoord ), () => {
        If(u.reproject, ()=>{
            sampleCoord.xy.assign(texture(u.remapTexture, h.realCoords(sampleCoord.xy)))
        })
        const {localCoord, textureIdx} = h.getLocalCoord(sampleCoord)
        // Scale up
        localCoord.assign( fract( localCoord ) );
        Color.assign( h.sampleSurfaceColor(localCoord, textureIdx).color );
    }).Else(() => {Color.assign( vec4( u.nanColor, u.nanAlpha ) )});
    return Color
})

const sphereVertex = Fn(() =>{
    const sampleCoord = h.giveUV( positionGeometry ).toVar("sampleCoord");
    const newPosition = positionGeometry.toVar('newPosition');
    If( h.inUnitSquare( sampleCoord ), () => {
        const normal = normalize( positionGeometry );
        const {localCoord, textureIdx} = h.getLocalCoord(sampleCoord.xy)
        const dispStrength = float( 0 ).toVar( 'dispStrength' );
        If( u.bivariate, () => {
            dispStrength.assign( h.sample2ToOrder( localCoord, textureIdx, u.bivariateSelection ).r );
        } ).Else( () => {
            dispStrength.assign( h.sample1( localCoord, textureIdx ) );
        } );
        If( h.isNanVal( dispStrength ).not(), () => {
            newPosition.addAssign( normal.mul( dispStrength.sub( u.displaceZero ) ).mul( u.displacement ) );
        } )
    })
    return newPosition;
})

export function createSphereMaterial(){
    const material = new THREE.NodeMaterial();
    material.transparent = true;
    material.positionNode = sphereVertex();
    material.colorNode = lit( Fn( () => h.overlayOr( maskAndBorder().toVar( 'early' ), () => sphereColor() ) )(), meshNDotL() );
    return material
}
