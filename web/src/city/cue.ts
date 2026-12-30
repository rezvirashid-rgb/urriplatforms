import type * as THREE from 'three';

/**
 * How the city tells the sound engine what is happening. Buildings call `cue` at the moment something moves,
 * so the sound can never drift away from the picture. Nothing happens here until sound is switched on.
 */
export type At = THREE.Object3D | THREE.Vector3 | null;
export interface CueOptions { rate?: number; gain?: number; delay?: number }
type Listener = (name: string, at: At, o: CueOptions) => void;
let listener: Listener | null = null;
export const onCue = (fn: Listener | null) => { listener = fn; };
export const cue = (name: string, at: At = null, o: CueOptions = {}) => listener?.(name, at, o);

/** Things that hum, roll or fly for as long as they move. `level` answers 0 to 1, `rate` the pitch. */
export interface Hum { name: string; of: THREE.Object3D; level: () => number; rate?: () => number }
export const hums: Hum[] = [];
export const hum = (name: string, of: THREE.Object3D, level: () => number, rate?: () => number) => { hums.push({ name, of, level, rate }); };
