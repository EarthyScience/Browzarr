import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useShallow } from 'zustand/shallow';
import { usePlotStore } from '@/stores/PlotStore';
import { sunVector } from '@/lib/sunVector';

const LENGTH = 3;

// Arrow from the origin towards the sun
export const SunDirection = () => {
    const {sunAzimuth, sunElevation} = usePlotStore(useShallow(s => ({
        sunAzimuth: s.sunAzimuth, sunElevation: s.sunElevation
    })));
    const arrow = useMemo(() => new THREE.ArrowHelper(
        new THREE.Vector3(0, 0, 1), new THREE.Vector3(), LENGTH, '#ffcc00', LENGTH * 0.1, LENGTH * 0.05
    ), []);
    const direction = useMemo(() => sunVector(sunAzimuth, sunElevation), [sunAzimuth, sunElevation]);
    useEffect(() => () => arrow.dispose(), [arrow]);

    return <primitive object={arrow} quaternion={new THREE.Quaternion().setFromUnitVectors(arrow.up, direction)} />;
};
