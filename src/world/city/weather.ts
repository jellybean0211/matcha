import * as THREE from 'three';
import type { Season, WeatherKind } from '../../contract';
import { makeRandom } from '../../rng';

type Air = 'petals' | 'leaves' | 'snow' | 'rain' | 'motes';
const LOOK: Record<Air, { size: [number, number]; fall: number; wind: number; sway: number; spin: number; colors: [number, number]; share: number; alpha: number }> = {
  petals: { size: [0.34, 0.42], fall: 2.2, wind: 1.6, sway: 1.6, spin: 1.6, colors: [0xf7cfda, 0xf3a9c0], share: 0.4, alpha: 1 },
  leaves: { size: [0.55, 0.7], fall: 3.2, wind: 2.2, sway: 2.2, spin: 2, colors: [0xe08a30, 0xc4472a], share: 0.35, alpha: 1 },
  snow: { size: [0.3, 0.3], fall: 4.5, wind: 1.2, sway: 1.2, spin: 0.7, colors: [0xffffff, 0xe6f0f8], share: 1, alpha: 1 },
  rain: { size: [0.045, 2.1], fall: 52, wind: 5, sway: 0, spin: 0, colors: [0xc6d8e6, 0xa9c0d2], share: 1, alpha: 0.42 },
  motes: { size: [0.14, 0.14], fall: 0.3, wind: 0.7, sway: 1.8, spin: 0.5, colors: [0xfff0c0, 0xffe09a], share: 0.3, alpha: 0.75 },
};
export function airFor(season: Season, weather: WeatherKind): Air {
  if (weather === 'rain') return 'rain';
  if (weather === 'snow' || season === 'winter') return 'snow';
  return season === 'spring' ? 'petals' : season === 'autumn' ? 'leaves' : 'motes';
}
/** One draw call of particles that moves on the GPU. Nothing falls inside the cafe lot. */
export class Weather {
  readonly mesh: THREE.InstancedMesh;
  private material: THREE.ShaderMaterial;
  private max: number;
  constructor(lowDetail: boolean) {
    this.max = lowDetail ? 260 : 1700;
    const quad = new THREE.PlaneGeometry(1, 1), rand = makeRandom(99);
    quad.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: this.max * 4 }, () => rand()), 4));
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uSize: { value: new THREE.Vector2() }, uFall: { value: 1 }, uWind: { value: 0 }, uSway: { value: 0 }, uSpin: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uLight: { value: 1 }, uAlpha: { value: 1 }, uRoom: { value: 0 } },
      vertexShader: `
        attribute vec4 aSeed; uniform float uTime, uFall, uWind, uSway, uSpin, uRoom; uniform vec2 uSize; varying float vMix; varying vec2 vUv;
        void main() {
          vec3 box = vec3(150.0, 46.0, 110.0);
          vec3 p = aSeed.xyz * box + vec3(uWind, -uFall, uWind * 0.35) * uTime * (0.7 + aSeed.w * 0.6);
          p.x += sin(uTime * (0.6 + aSeed.w) + aSeed.x * 40.0) * uSway; p.z += cos(uTime * (0.5 + aSeed.y) + aSeed.z * 40.0) * uSway;
          p = mod(p, box) - vec3(75.0, 0.3, 50.0);
          vec3 v = vec3(position.xy * uSize * (0.7 + aSeed.w * 0.6), 0.0);
          if (uSpin > 0.0) {
            float a = uTime * uSpin * (0.5 + aSeed.x) + aSeed.y * 6.3, b = uTime * uSpin * 0.7 + aSeed.z * 6.3;
            v = vec3(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a), 0.0);
            v = vec3(v.x * cos(b), v.y, v.x * sin(b));
          } else {
            vec3 toEye = cameraPosition - p; vec2 side = normalize(vec2(toEye.z, -toEye.x)); v = vec3(v.x * side.x + v.y * uWind / uFall, v.y, v.x * side.y);
          }
          if (abs(p.x) < 14.5 && p.z < 0.5 && p.z > -23.0) v *= 0.0;
          // In the open room view, nothing may fall between the camera and the floor of the cafe.
          vec3 floorAt = cameraPosition + (p - cameraPosition) * ((cameraPosition.y - 1.0) / max(0.1, cameraPosition.y - p.y));
          if (abs(floorAt.x) < 15.0 && floorAt.z < 1.0 && floorAt.z > -23.0) v *= 1.0 - uRoom;
          vMix = aSeed.w; vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p + v, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uA, uB; uniform float uLight, uAlpha; varying float vMix; varying vec2 vUv;
        void main() {
          vec2 q = abs(vUv - 0.5); if (q.x + q.y * 0.6 > 0.5 && uAlpha > 0.5) discard;
          gl_FragColor = vec4(mix(uA, uB, vMix) * uLight, uAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(quad, this.material, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  update(season: Season, weather: WeatherKind, night: number, time: number, room: number): void {
    const look = LOOK[airFor(season, weather)], u = this.material.uniforms;
    u.uTime.value = time;
    u.uRoom.value = room;
    u.uSize.value.set(...look.size);
    u.uFall.value = look.fall * (weather === 'snow' ? 1.5 : 1);
    u.uWind.value = look.wind;
    u.uSway.value = look.sway;
    u.uSpin.value = look.spin;
    u.uA.value.set(look.colors[0]);
    u.uB.value.set(look.colors[1]);
    u.uAlpha.value = look.alpha;
    u.uLight.value = 1.05 - night * 0.7;
    this.mesh.count = Math.round(this.max * look.share * (season === 'winter' && weather !== 'snow' && weather !== 'rain' ? 0.3 : 1));
  }
  dispose(): void { this.mesh.geometry.dispose(); this.material.dispose(); this.mesh.dispose(); }
}
