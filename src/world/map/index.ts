import * as THREE from 'three';
import type { CameraAnchor, GameState, WorldContext, WorldModule } from '../../contract';
import { DISTRICTS, EMPIRE } from '../../data';
import { clamp } from '../../selectors';
import { fitSites, Flyover, mapFrames } from './camera';
import { buildDistricts } from './districts';
import { buildGround, buildWater } from './ground';
import { SITES } from './layout';
import { MapBatch } from './mapBatch';
import { mapTime, patternMaterial, syncNight } from './materials';
import { Milestones } from './milestones';
import { Sites } from './sites';
import { MapSky } from './sky';
import { Sparks } from './sparks';
import { Traffic } from './traffic';

/** A locked district keeps some colour, so the city never looks unfinished. */
const LOCKED_GREY = 0.55;
const PAINT_SECONDS = 1.4, FLIGHT_SECONDS = 1.1;
const CLOSE = new THREE.Vector3(6, 34, 40);
const FIREWORK = [0x9be05a, 0xffd23c, 0xf3f1ea, 0xff7aa0, 0x7fd8ff];

export function createMap(ctx: WorldContext): WorldModule {
  const group = new THREE.Group();
  const sky = new MapSky(ctx.lowDetail), sparks = new Sparks(), sites = new Sites(sparks), milestones = new Milestones(sparks), traffic = new Traffic(ctx.lowDetail), flyover = new Flyover();
  const batch = new MapBatch();
  buildGround(batch);
  buildDistricts(batch);
  const city = batch.buildMap();
  const waterMaterial = patternMaterial('water', 0x2f86a8), water = buildWater(waterMaterial);
  group.add(sky.group, city.group, water, sites.group, milestones.group, traffic.group, sparks.points);

  const map: CameraAnchor = { position: new THREE.Vector3(0, 100, 80), target: new THREE.Vector3(), fov: 24, tilt: { focus: 0.48, blur: 0.14 } };
  const wide: CameraAnchor = { ...map, position: map.position.clone(), target: map.target.clone() }, spot = new THREE.Vector3(), eyeAt = new THREE.Vector3();
  let near = 0;
  const grey: number[] = [0, ...DISTRICTS.map(() => 1)];
  let fresh = true, season = '', size = '', nextRocket = 0, camera = '';

  /** Districts turn from a bare grey model to full colour when they unlock. */
  function paint(state: Readonly<GameState>, dt: number, seasonKey: string, look: { season: Parameters<typeof city.paint>[0]['season'] }): boolean {
    const moved: number[] = [];
    for (const d of state.business.districts) {
      const goal = d.status === 'locked' ? LOCKED_GREY : 0, now = grey[d.id];
      if (now === goal) continue;
      grey[d.id] = fresh ? goal : goal > now ? Math.min(goal, now + dt / PAINT_SECONDS) : Math.max(goal, now - dt / PAINT_SECONDS);
      moved.push(d.id);
    }
    const all = fresh || seasonKey !== season;
    if (all) city.paint({ ...look, grey });
    else if (moved.length) city.paint({ ...look, grey }, moved);
    if (all || moved.length) sites.setGrey(grey);
    season = seasonKey;
    return all;
  }
  return {
    group,
    anchors: { map, flyover: flyover.anchor },
    update(state, view, dt) {
      syncNight();
      mapTime.value = view.time;
      const { business } = state, wasFresh = fresh;
      if (view.camera !== camera) {
        camera = view.camera;
        if (camera === 'flyover') flyover.restart();
      }
      let shadows = sites.sync(state);
      shadows = milestones.sync(business.milestones, !wasFresh) || shadows;
      shadows = paint(state, dt, view.season, { season: view.season }) || shadows;
      fresh = false;
      shadows = sites.update(state.view.selectedSite, view.time, dt, camera === 'flyover') || shadows;
      shadows = milestones.update(view.night, view.time, dt, camera === 'flyover') || shadows;
      traffic.update(view.time, business.branches.length, business.milestones.includes(50));
      waterMaterial.color.set(view.season === 'monsoon' ? 0x6f8f7a : 0x2f86a8).multiplyScalar(1 - view.night * 0.6);
      const eye = camera === 'flyover' ? flyover.anchor : map;
      sky.update(view, shadows, eye.position.y / 0.8);
      const scene = group.parent;
      if (scene instanceof THREE.Scene) { scene.fog = sky.fog; scene.background = sky.background; }

      if (camera === 'flyover') {
        flyover.update(dt);
        nextRocket -= dt;
        if (nextRocket <= 0 && business.branches.length >= EMPIRE.goal) {
          nextRocket = (flyover.done ? 0.35 : 0.7) + Math.random() * 0.5;
          const base = SITES[Math.floor(Math.random() * SITES.length)].position;
          sparks.burst(new THREE.Vector3(base.x, 24 + Math.random() * 12, base.z - 6), 90, [FIREWORK[Math.floor(Math.random() * FIREWORK.length)], 0xffffff], 15, 1.7, true);
        }
      } else {
        const key = `${window.innerWidth}x${window.innerHeight}`;
        if (key !== size) { size = key; fitSites(wide, mapFrames(window.innerWidth, window.innerHeight), window.innerWidth / window.innerHeight); }
        // A new cafe is worth a flight: down to its roof and back up.
        const site = state.view.selectedSite?.closeUp ? SITES.find((s) => s.district === state.view.selectedSite!.district && s.site === state.view.selectedSite!.site) : undefined;
        if (site) spot.copy(site.position);
        near = clamp(near + (site ? dt : -dt) / FLIGHT_SECONDS);
        const k = near * near * (3 - 2 * near);
        map.position.lerpVectors(wide.position, eyeAt.copy(spot).add(CLOSE), k);
        map.target.lerpVectors(wide.target, spot, k);
        map.fov = wide.fov;
      }
      sparks.update(dt);
    },
    onEvent(event) {
      if (event.type !== 'stateReplaced') return;
      fresh = true;
      sites.forget();
      flyover.restart();
    },
    getPoint: (id) => sites.getPoint(id),
    dispose() {
      for (const part of [sky, sparks, sites, milestones, traffic, city]) part.dispose();
      waterMaterial.dispose();
      water.geometry.dispose();
      group.removeFromParent();
    },
  };
}
