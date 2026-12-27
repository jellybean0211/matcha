import * as THREE from 'three';
import type { Season, WeatherKind } from '../../contract';

/** `room` is 1 in the open room view: the sun then stands higher and more in front, so the neighbours do not shade the tables. */
export interface SkyInput { room: number; sun: number; night: number; season: Season; weather: WeatherKind; time: number }
const mix = THREE.MathUtils.lerp;
const SEASON_AIR: Record<Season, { horizon: number; haze: number }> = {
  spring: { horizon: 0xdfe9ea, haze: 1 }, summer: { horizon: 0xf3e2bd, haze: 1.5 }, autumn: { horizon: 0xecd6b8, haze: 1.2 }, winter: { horizon: 0xdbe4ec, haze: 1.3 },
};
const WEATHER_DIM: Record<WeatherKind, number> = { clear: 0, heatwave: 0, cloudy: 0.45, rain: 0.68, snow: 0.55 };

/** Sun, moon, sky dome and fog. One light plays both sun and moon: it dips to zero before it changes sides. */
export class Sky {
  readonly group = new THREE.Group();
  readonly light = new THREE.DirectionalLight(0xffe2b8, 3);
  readonly fog = new THREE.Fog(0xcfdde4, 120, 420);
  readonly background = new THREE.Color();
  private hemi = new THREE.HemisphereLight(0xbfd8ff, 0x6a5a48, 0.9);
  private uniforms = {
    uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() },
    uNight: { value: 0 }, uCloud: { value: 0 }, uTime: { value: 0 },
  };
  private dome: THREE.Mesh;
  private c = { a: new THREE.Color(), b: new THREE.Color() };

  constructor(lowDetail: boolean) {
    const { light } = this;
    light.castShadow = true;
    light.shadow.mapSize.setScalar(lowDetail ? 2048 : 4096);
    light.shadow.normalBias = 0.07;
    light.shadow.bias = -0.0003;
    light.shadow.radius = 2.5;
    Object.assign(light.shadow.camera, { left: -72, right: 72, top: 66, bottom: -58, near: 1, far: 300 });
    light.target.position.set(0, 0, -6);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uniforms,
      vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uGlow; uniform vec3 uSun; uniform float uNight; uniform float uCloud; uniform float uTime; varying vec3 vDir;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(vec3(i, 1.0)), hash(vec3(i + vec2(1.0, 0.0), 1.0)), f.x), mix(hash(vec3(i + vec2(0.0, 1.0), 1.0)), hash(vec3(i + 1.0, 1.0)), f.x), f.y); }
        void main() {
          vec3 d = normalize(vDir); float h = max(d.y, 0.0);
          vec3 c = mix(uHorizon, uTop, pow(h, 0.55));
          float s = max(dot(d, uSun), 0.0);
          c += uGlow * (pow(s, 6.0) * 0.35 + smoothstep(0.9985, 0.9992, s) * 2.0) * (1.0 - uCloud);
          if (h > 0.02) {
            vec2 q = d.xz / (h + 0.18) * 2.4 + uTime * 0.012;
            float n = noise(q) * 0.6 + noise(q * 2.3) * 0.3 + noise(q * 5.0) * 0.1;
            float cloud = smoothstep(0.62 - uCloud * 0.42, 0.8 - uCloud * 0.3, n) * smoothstep(0.02, 0.2, h);
            c = mix(c, mix(vec3(0.95, 0.96, 0.98) * (1.0 - uCloud * 0.45), uTop * 1.8 + 0.01, uNight), cloud * 0.7);
            vec3 cell = floor(d * 130.0);
            float star = step(0.9965, hash(cell)) * smoothstep(0.55, 0.1, length(fract(d * 130.0) - 0.5));
            c += star * uNight * (1.0 - uCloud) * (0.6 + 0.4 * sin(uTime * 2.0 + hash(cell) * 60.0)) * smoothstep(0.05, 0.3, h);
          }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    this.group.add(light, light.target, this.hemi, this.dome);
  }
  update({ room, sun, night, season, weather, time }: SkyInput): void {
    const { light, hemi, fog, uniforms, background, c } = this;
    const dim = WEATHER_DIM[weather], air = SEASON_AIR[season];
    const angle = Math.PI * (0.1 + sun * 0.8), low = 1 - Math.sin(angle);
    const moon = night > 0.72;
    if (moon) light.position.set(-46, 78, 52);
    else light.position.set(Math.cos(angle) * mix(92, 58, room), 14 + room * 22 + Math.sin(angle) * mix(74, 52, room), 50);
    uniforms.uSun.value.copy(light.position).normalize();
    const warm = Math.min(1, low * 1.35);
    if (moon) light.color.set(0x9db8ff);
    else light.color.set(0xfff0d4).lerp(c.a.set(0xff9c52), warm).lerp(c.a.set(0xe6ecf2), dim * 0.7);
    light.intensity = moon ? ((night - 0.72) / 0.28) * 0.55 * (1 - dim * 0.4) : 3.1 * (1 - night / 0.72) * (1 - dim * 0.72);
    light.position.add(light.target.position);
    hemi.color.set(0xc4dcff).lerp(c.a.set(0x3b4f86), night);
    hemi.groundColor.set(0x7a6650).lerp(c.a.set(0x1a1c2a), night);
    hemi.intensity = mix(0.95 + dim * 0.55, 0.5, night);

    uniforms.uTop.value.set(0x4f93cf).lerp(c.a.set(0x7b8791), dim).lerp(c.a.set(0x060b1c), night);
    const dusk = Math.min(1, warm * 0.9) * (1 - dim);
    uniforms.uHorizon.value.set(air.horizon).lerp(c.a.set(0xffb274), dusk).lerp(c.a.set(0xaab3ba), dim).lerp(c.a.set(0x1b2747), night);
    uniforms.uGlow.value.set(moon ? 0xbcd0ff : 0xffd9a0).multiplyScalar(moon ? 0.35 : 1);
    uniforms.uNight.value = night;
    uniforms.uCloud.value = dim;
    uniforms.uTime.value = time;
    fog.color.copy(uniforms.uHorizon.value).lerp(uniforms.uTop.value, 0.25);
    const haze = air.haze * (weather === 'heatwave' ? 1.5 : 1 + dim * 0.9);
    fog.near = 150 / Math.sqrt(haze);
    fog.far = 520 / haze;
    background.copy(fog.color);
  }
  dispose(): void {
    this.dome.geometry.dispose();
    (this.dome.material as THREE.Material).dispose();
    this.light.dispose();
  }
}
