import * as u from './utils/uniforms'
import * as h from './utils/commonHelpers';
import * as THREE from 'three/webgpu'
import { abs, bool, clamp, cross, dot, Fn, normalize, vec3, vec4, If, float,
    fract, select, cos, positionGeometry,
    texture, varyingProperty} from 'three/tsl';
import { lit, sunLocal } from './utils/lighting';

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

// Where the data for a sphere position is stored. Shared by color and displacement so they read the same place. Must be called inside an Fn
const locateData = (position: any) => {
    const sampleCoord = h.giveUV( position ).toVar();
    const inBounds = h.inUnitSquare( sampleCoord ).toVar(); // Checked before the remap replaces the UV
    If( u.reproject, () => {
        sampleCoord.assign( texture( u.remapTexture, h.realCoords( sampleCoord ) ).rg );
    });
    return { inBounds, ...h.getLocalCoord( sampleCoord ) };
}

const sphereColor = Fn( () => {
    const Color = vec4( 1,0,0,1 ).toVar( 'Color' );
    const aPosition = positionGeometry.toVar('aPosition');
    const {inBounds, localCoord, textureIdx} = locateData( aPosition );
    If( inBounds, () => {
        Color.assign( h.sampleSurfaceColor(localCoord, textureIdx).color );
    }).Else(() => {Color.assign( vec4( u.nanColor, u.nanAlpha ) )});
    return Color
})

// Displaced position of a point on the unit sphere
const displaced = Fn(([normal] : [any]) =>{
    const {inBounds, localCoord, textureIdx} = locateData( normal );
    const newPosition = normal.toVar();
    If( inBounds, () => {
        const dispStrength = float( 0 ).toVar();
        const isNan = bool( false ).toVar();
        // Same scaling and NaN rules as the color
        If( u.bivariate, () => {
            const bivar = h.sample2ToOrder( localCoord, textureIdx, u.bivariateSelection ).toVar();
            dispStrength.assign( bivar.r );
            isNan.assign( h.isNanVal( bivar.r ).or( h.isNanVal( bivar.g ) ) );
        } ).Else( () => {
            dispStrength.assign( h.rescaler( h.sample1( localCoord, textureIdx ) ) );
            isNan.assign( h.isNanVal( dispStrength ) );
            dispStrength.assign( clamp( dispStrength.mul( u.cScale ).add( u.cOffset ), 0.0, 0.995 ) );
        } );
        If( isNan.not(), () => {
            newPosition.addAssign( normal.mul( dispStrength.sub( u.displaceZero ) ).mul( u.displacement ) );
        } )
    })
    return newPosition;
})

const vNormal = varyingProperty( 'vec3', 'vSphereNormal' );

// Also writes vNormal, the smooth normal of the displaced surface, from two neighbours about one triangle edge away
const sphereVertex = Fn(() => {
    const normal = normalize( positionGeometry ).toVar();
    const position = displaced( normal ).toVar();
    vNormal.assign( normal );
    If( u.useLighting, () => {
        const ref = select( abs( normal.y ).greaterThan( 0.9 ), vec3( 1, 0, 0 ), vec3( 0, 1, 0 ) ); // Never parallel to normal
        const tangent = normalize( cross( ref, normal ) ).toVar();
        const bitangent = cross( normal, tangent ).toVar();
        const edge = (axis: any) => displaced( normalize( normal.add( axis.mul( u.sphereEpsilon ) ) ).toVar() ).sub( position ).toVar();
        vNormal.assign( normalize( cross( edge( tangent ), edge( bitangent ) ) ) );
    });
    return position;
})

export function createSphereMaterial(){
    const material = new THREE.NodeMaterial();
    material.transparent = true;
    material.positionNode = sphereVertex();
    material.colorNode = lit( Fn( () => h.overlayOr( maskAndBorder().toVar( 'early' ), () => sphereColor() ) )(), dot( normalize( vNormal ), sunLocal() ) );
    return material
}
