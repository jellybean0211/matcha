/**
 * Runs one module alone: /dev.html?module=bricks|city|cafe|map|street|shift-ui|office-ui
 * Options: &fixture=<name> &camera=<view> &hour=19 &season=monsoon &weather=rain &district=4 &orbit
 * `street` shows city and cafe together. UI modules log their actions instead of applying them.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { setNight } from '../bricks';
import type { GameState, Season, UiModule, ViewId, WeatherKind, WorldContext, WorldModule } from '../contract';
import { type FixtureName, makeFixture } from '../fixtures';
import { CameraRig } from '../render/cameraRig';
import { Picker } from '../render/picker';
import { createPipeline } from '../render/post';
import { makeView, nightAt } from '../view';
import '../ui/theme.css';

const q = new URLSearchParams(location.search);
const name = q.get('module') ?? 'bricks';
const DEFAULTS: Record<string, [FixtureName, ViewId]> = {
  bricks: ['fresh', 'street'], city: ['fresh', 'street'], street: ['fresh', 'street'], cafe: ['shift-busy', 'counter'], map: ['empire-12', 'map'], 'shift-ui': ['shift-busy', 'counter'], 'office-ui': ['office-rich', 'street'],
};
const [defaultFixture, defaultCamera] = DEFAULTS[name] ?? DEFAULTS.bricks;
const state: GameState = makeFixture((q.get('fixture') as FixtureName) ?? defaultFixture);
state.view.camera = (q.get('camera') as ViewId) ?? defaultCamera;

const pipeline = createPipeline(document.querySelector<HTMLCanvasElement>('#game')!, q.has('low'));
const ctx: WorldContext = { renderer: pipeline.renderer, lowDetail: q.has('low') };
const scene = new THREE.Scene();
scene.environment = pipeline.environment;
scene.background = new THREE.Color(0x20262a);
const worlds: WorldModule[] = [];
let ui: UiModule | null = null;
if (name === 'bricks') worlds.push((await import('./gallery')).createGallery());
if (name === 'city' || name === 'street') worlds.push((await import('../world/city')).createCity(ctx));
if (name === 'cafe' || name === 'street') worlds.push((await import('../world/cafe')).createCafe(ctx));
if (name === 'map') worlds.push((await import('../world/map')).createMap(ctx));
if (name === 'shift-ui') ui = (await import('../ui/shift')).createShiftUi();
if (name === 'office-ui') ui = (await import('../ui/office')).createOfficeUi();
for (const w of worlds) scene.add(w.group);

const ownLight = name === 'bricks' || name === 'cafe';
const sun = new THREE.DirectionalLight(0xffdfb0, 3), sky = new THREE.HemisphereLight(0xbfd8ff, 0x6a5a48, 0.8);
sun.position.set(34, 48, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, far: 200 });
if (ownLight) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6a6e72, roughness: 0.9 }));
  ground.position.y = -0.62;
  ground.receiveShadow = true;
  scene.add(sun, sky, ground);
}
const rig = new CameraRig(), picker = new Picker(rig.camera);
const layer = document.createElement('div');
layer.className = 'layer';
document.body.append(layer);
ui?.mount({
  root: layer, testMode: false,
  dispatch: (action) => { console.info('action', JSON.stringify(action)); return { ok: true }; },
  pan: () => ({ x: 0, y: 0 }),
  project: (id) => (id.startsWith('customer:') ? { x: innerWidth * (0.2 + 0.2 * (Number(id.slice(9)) - 1)), y: innerHeight * 0.4, visible: true } : { x: innerWidth / 2, y: innerHeight / 2, visible: true }),
});
const canvas = pipeline.renderer.domElement;
const orbit = q.has('orbit') ? new OrbitControls(rig.camera, canvas) : null;
canvas.addEventListener('pointerdown', (e) => { const id = picker.at(e.clientX, e.clientY, scene); console.info('pick', id); ui?.onPick(id, 'down', state); });
window.addEventListener('resize', () => pipeline.resize());

let last = performance.now(), time = 0, started = false;
function frame(now: number): void {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  time += dt;
  const view = makeView(state, time, q.has('low'));
  if (q.has('hour')) { view.hour = Number(q.get('hour')); view.night = nightAt(view.hour); view.sun = Math.min(1, Math.max(0, (view.hour - 6) / 12.5)); }
  if (q.has('season')) view.season = q.get('season') as Season;
  if (q.has('weather')) view.weather = q.get('weather') as WeatherKind;
  if (q.has('district')) view.district = Number(q.get('district'));
  setNight(view.night);
  scene.environmentIntensity = 0.42 - view.night * 0.3;
  sun.intensity = 3 * (1 - view.night);
  sky.intensity = 0.8 - view.night * 0.6;
  for (const w of worlds) w.update(state, view, dt);
  ui?.update(state, view, dt);
  const anchor = worlds.map((w) => w.anchors[view.camera] ?? Object.values(w.anchors)[0]).find(Boolean);
  if (anchor && !(orbit && started)) {
    rig.go(anchor, true);
    rig.update(dt);
    orbit?.target.copy(anchor.target);
    started = true;
  }
  orbit?.update();
  pipeline.render(scene, rig.camera, view.night, orbit ? { focus: 0.5, blur: 0 } : rig.tilt);
  document.title = `${name}: ${pipeline.renderer.info.render.calls} calls`;
  requestAnimationFrame(frame);
}
Object.assign(window, { __harness: { state, worlds, scene, renderer: pipeline.renderer } });
requestAnimationFrame(frame);
document.documentElement.dataset.ready = 'true';
