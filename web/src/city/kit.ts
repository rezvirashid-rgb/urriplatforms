import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Repeatable random numbers, so the city looks the same on every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Vec = [number, number, number];
export interface Place { at?: Vec; rot?: Vec; scale?: number | Vec }

const tmpColor = new THREE.Color();

function matrix({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1 }: Place) {
  const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    s,
  );
}

/**
 * Collects many small shapes and merges them, so a whole building costs the
 * graphics card one or two draw calls instead of hundreds.
 */
export class Kit {
  private solids: THREE.BufferGeometry[] = [];
  private lights: THREE.BufferGeometry[] = [];
  private panes: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  private base = new THREE.Matrix4();

  /** Everything added after this call is placed relative to `p`. */
  origin(p: Place = {}) { this.base = matrix(p); return this; }

  private paint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, gain: number, p: Place) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.applyMatrix4(matrix(p).premultiply(this.base));
    tmpColor.set(color).multiplyScalar(gain);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) tmpColor.toArray(arr, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }

  /** A shape that is lit by the sun. */
  solid(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, p: Place = {}) {
    this.solids.push(this.paint(geo, color, 1, p)); return this;
  }
  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, at: Vec, rot?: Vec) {
    return this.solid(new THREE.BoxGeometry(w, h, d), color, { at: [at[0], at[1] + h / 2, at[2]], rot });
  }
  /** A shape that glows by itself. `gain` above 1 makes it bloom. */
  glow(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, gain = 1, p: Place = {}) {
    this.lights.push(this.paint(geo, color, gain, p)); return this;
  }
  /** One lit window, facing +z before rotation. */
  pane(w: number, h: number, color: THREE.ColorRepresentation, gain: number, p: Place) {
    const m = matrix(p).multiply(new THREE.Matrix4().makeScale(w, h, 1)).premultiply(this.base);
    this.panes.push({ m, c: new THREE.Color(color).multiplyScalar(gain) }); return this;
  }

  build(mats: Materials, name = ''): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    if (this.solids.length) {
      const mesh = new THREE.Mesh(mergeGeometries(this.solids), mats.solid);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    if (this.lights.length) group.add(new THREE.Mesh(mergeGeometries(this.lights), mats.glow));
    if (this.panes.length) {
      const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mats.pane, this.panes.length);
      this.panes.forEach(({ m, c }, i) => { inst.setMatrixAt(i, m); inst.setColorAt(i, c); });
      inst.computeBoundingSphere();
      group.add(inst);
    }
    this.solids = []; this.lights = []; this.panes = [];
    return group;
  }
}

export interface Materials {
  solid: THREE.MeshStandardMaterial;
  glow: THREE.MeshBasicMaterial;
  pane: THREE.MeshBasicMaterial;
}
export function makeMaterials(): Materials {
  return {
    solid: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    pane: new THREE.MeshBasicMaterial(),
  };
}

/** Rounded rectangle slab, lying flat, `h` thick, bottom at y = 0. */
export function slab(w: number, d: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = w / 2, y = d / 2;
  r = Math.min(r, x - 0.01, y - 0.01);
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
    .lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false)
    .lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
    .lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 5 });
  g.rotateX(-Math.PI / 2);
  return g;
}

/** A line of light with pulses running along it. */
export function lightLine(points: THREE.Vector3[], color: THREE.ColorRepresentation, radius = 0.12, pulses = 3, segments = 64) {
  const curve = new THREE.CatmullRomCurve3(points);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uReveal: { value: 1 }, uGain: { value: 1 },
      uPulses: { value: pulses }, uColor: { value: new THREE.Color(color) },
    },
    vertexShader: `varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `
      uniform float uTime, uReveal, uGain, uPulses; uniform vec3 uColor; varying float vU;
      void main(){
        if (vU > uReveal) discard;
        float p = fract(vU * uPulses - uTime * .35);
        float head = smoothstep(.55, 1., p);
        gl_FragColor = vec4(uColor * (.45 + head * 2.6) * uGain, .35 + head * .65);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 5, false), mat);
  mesh.frustumCulled = false;
  return { mesh, mat, curve };
}
