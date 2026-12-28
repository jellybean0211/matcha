import * as THREE from 'three';
import type { Season, WeatherKind, WorldView } from '../../contract';
import { makeRandom } from '../../rng';

const DIM: Record<WeatherKind, number> = { clear: 0, heatwave: 0, cloudy: 0.4, rain: 0.6, snow: 0.45 };
const HORIZON: Record<Season, number> = { spring: 0xdbe9ea, summer: 0xf1e3c2, autumn: 0xefd9bb, winter: 0xdde6ee };
/** Light, sky and falling weather of the map scene. The shadow map is redrawn only when something with a shadow moved. */
export class MapSky {
  readonly group = new THREE.Group();
  readonly fog = new THREE.Fog(0xcfdde4, 200, 560);
  readonly background = new THREE.Color();
  private sun = new THREE.DirectionalLight(0xfff0d4, 3);
  private hemi = new THREE.HemisphereLight(0xc4dcff, 0x7a6650, 0.9);
  private uniforms = { uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uNight: { value: 0 }, uTime: { value: 0 } };
  private dome: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private fall: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private lastSun = new THREE.Vector3();

  constructor(lowDetail: boolean) {
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(lowDetail ? 2048 : 4096);
    sun.shadow.normalBias = 0.06;
    sun.shadow.bias = -0.0004;
    sun.shadow.autoUpdate = false;
    Object.assign(sun.shadow.camera, { left: -78, right: 78, top: 66, bottom: -66, near: 10, far: 330 });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(640, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.uniforms,
      vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uTop, uHorizon; uniform float uNight, uTime; varying vec3 vDir;
        float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        void main() {
          vec3 d = normalize(vDir), cell = floor(d * 120.0); float h = max(d.y, 0.0);
          vec3 c = mix(uHorizon, uTop, pow(h, 0.5));
          float star = step(0.996, hash(cell)) * smoothstep(0.5, 0.1, length(fract(d * 120.0) - 0.5));
          c += star * uNight * (0.6 + 0.4 * sin(uTime * 2.0 + hash(cell) * 60.0)) * smoothstep(0.03, 0.2, h);
          c += vec3(0.9, 0.95, 1.0) * smoothstep(0.9988, 0.9992, dot(d, normalize(vec3(-0.35, 0.3, -0.9)))) * uNight;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    const rand = makeRandom(31), n = lowDetail ? 300 : 1500, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, () => rand()), 3));
    this.fall = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: this.uniforms.uTime, uSpeed: { value: 5 }, uSize: { value: 0.5 }, uRain: { value: 0 }, uTint: { value: new THREE.Color() } },
      vertexShader: `uniform float uTime, uSpeed, uSize; varying float vSeed;
        void main() { vec3 box = vec3(130.0, 46.0, 130.0); vSeed = fract(position.x * 91.7);
          vec3 p = position * box; p.y -= uTime * uSpeed * (0.7 + vSeed * 0.5); p.x += uTime * 1.2 + sin(uTime + vSeed * 40.0) * 1.4;
          p = mod(p, box) - vec3(65.0, 0.0, 65.0); vec4 v = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * v; gl_PointSize = min(uSize * projectionMatrix[1][1] * 420.0 / -v.z, 48.0); }`,
      fragmentShader: `uniform float uRain; uniform vec3 uTint; varying float vSeed;
        void main() { vec2 q = gl_PointCoord - 0.5; if (uRain > 0.5 ? abs(q.x) > 0.05 : length(q * vec2(1.0, 1.0 + vSeed)) > 0.45) discard;
          gl_FragColor = vec4(uTint * (0.85 + vSeed * 0.3), uRain > 0.5 ? 0.35 : 0.9);
          #include <colorspace_fragment>
        }`,
    }));
    this.fall.frustumCulled = false;
    this.fall.renderOrder = 7;
    this.group.add(sun, sun.target, this.hemi, this.dome, this.fall);
  }
  /** `reach` is the camera's distance from what it looks at. Haze starts behind that. */
  update(view: WorldView, refreshShadow: boolean, reach: number): void {
    const { sun, hemi, uniforms, fog } = this, { night, season, weather } = view, dim = DIM[weather];
    const angle = Math.PI * (0.12 + view.sun * 0.76), low = 1 - Math.sin(angle), moon = night > 0.7;
    if (moon) sun.position.set(-70, 110, 70); else sun.position.set(Math.cos(angle) * 120, 40 + Math.sin(angle) * 85, 78);
    if (moon) sun.color.set(0x9db8ff); else sun.color.set(0xfff0d4).lerp(T.set(0xff9c52), Math.min(1, low * 1.3)).lerp(T.set(0xe6ecf2), dim * 0.7);
    sun.intensity = moon ? ((night - 0.7) / 0.3) * 0.6 : 3 * (1 - night / 0.7) * (1 - dim * 0.65);
    hemi.color.set(0xc4dcff).lerp(T.set(0x3b4f86), night);
    hemi.groundColor.set(0x7a6650).lerp(T.set(0x1a1c2a), night);
    hemi.intensity = THREE.MathUtils.lerp(0.95 + dim * 0.55, 0.55, night);
    uniforms.uTop.value.set(0x4f93cf).lerp(T.set(0x7b8791), dim).lerp(T.set(0x060b1c), night);
    uniforms.uHorizon.value.set(HORIZON[season]).lerp(T.set(0xffb274), Math.min(1, low) * (1 - dim)).lerp(T.set(0xaab3ba), dim).lerp(T.set(0x1b2747), night);
    uniforms.uNight.value = night;
    uniforms.uTime.value = view.time;
    fog.color.copy(uniforms.uHorizon.value).lerp(uniforms.uTop.value, 0.25);
    fog.near = reach * 1.35 + 60;
    fog.far = reach * 2.2 + 420 - dim * 120;
    this.background.copy(fog.color);
    if (refreshShadow || this.lastSun.distanceToSquared(sun.position) > 4) {
      this.lastSun.copy(sun.position);
      sun.shadow.needsUpdate = true;
    }
    const u = this.fall.material.uniforms, rain = weather === 'rain', snow = weather === 'snow' || season === 'winter';
    this.fall.visible = rain || snow || season === 'spring' || season === 'autumn';
    this.fall.geometry.setDrawRange(0, rain || weather === 'snow' ? 1500 : snow ? 420 : 170);
    u.uRain.value = rain ? 1 : 0;
    u.uSpeed.value = rain ? 46 : snow ? 5 : 2.4;
    u.uSize.value = rain ? 2.2 : snow ? 0.42 : 0.5;
    u.uTint.value.set(rain ? 0xb6cbdc : snow ? 0xffffff : season === 'spring' ? 0xf3b6c8 : 0xd9782b).multiplyScalar(1 - night * 0.55);
  }
  dispose(): void {
    this.dome.geometry.dispose(); this.dome.material.dispose();
    this.fall.geometry.dispose(); this.fall.material.dispose();
    this.sun.dispose();
  }
}
const T = new THREE.Color();
