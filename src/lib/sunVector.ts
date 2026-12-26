import { MathUtils, Vector3 } from 'three';

// World space unit vector towards the sun. Angles in degrees, azimuth 0 is +z and 90 is +x
export const sunVector = (azimuth: number, elevation: number, target = new Vector3()) =>
    target.setFromSphericalCoords(1, MathUtils.degToRad(90 - elevation), MathUtils.degToRad(azimuth));
