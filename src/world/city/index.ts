import * as THREE from 'three';
import { disposeGroup } from '../../bricks';
import type { GameState, WorldContext, WorldModule, WorldView } from '../../contract';
import { buildStreetEvent, removeStreetEvent, type StreetEvent } from './events';
import { Birds } from './birds';
import { GlowLayer } from './glow';
import { Pedestrians } from './pedestrians';
import { buildSeason } from './season';
import { Sky } from './sky';
import { buildStreet, type Street } from './street';
import { themeFor } from './themes';
import { Traffic } from './traffic';
import { Weather } from './weather';

/** Shorter than the camera glide in src/render/cameraRig.ts, so the way is clear on arrival. */
const FOLD_SECONDS = 1;
const EVENTS: StreetEvent[] = ['street-festival', 'roadworks'];

export function createCity(ctx: WorldContext): WorldModule {
  const group = new THREE.Group();
  const sky = new Sky(ctx.lowDetail), traffic = new Traffic(ctx.lowDetail), people = new Pedestrians(ctx.lowDetail), weather = new Weather(ctx.lowDetail), birds = new Birds(ctx.lowDetail), glow = new GlowLayer(110);
  group.add(sky.group, traffic.group, people.group, birds.mesh, weather.mesh, glow.mesh);
  const position = new THREE.Vector3(68, 77, 90), target = new THREE.Vector3(-1, 5, 3);
  const base = position.clone();
  let street: Street | null = null, streetId = 0;
  let season: THREE.Group[] = [], seasonKey = '';
  const risen = new THREE.Matrix4(), shift = new THREE.Matrix4();
  const shown = new Map<string, THREE.Group>();
  let wet = 0, open = 0, first = true;

  function dress(state: Readonly<GameState>, view: WorldView): void {
    const newStreet = view.district !== streetId || !street;
    if (newStreet) {
      street?.dispose();
      street = buildStreet(themeFor(view.district));
      streetId = view.district;
      group.add(street.group);
      glow.setFixed(street.marks);
      traffic.setDistrict(streetId);
    }
    const snowy = view.weather === 'snow', key = `${streetId}:${view.season}:${snowy}`;
    if (key !== seasonKey && street) {
      const seasonChanged = seasonKey.split(':')[1] !== view.season;
      seasonKey = key;
      season.forEach(disposeGroup);
      season = [buildSeason(street.marks, view.season, snowy), buildSeason(street.fold.marks, view.season, snowy, false)];
      group.add(season[0]);
      street.fold.group.add(season[1]);
      if (newStreet || seasonChanged) people.setScene(streetId, view.season);
    }
    const { events, week } = state.business;
    for (const kind of EVENTS) {
      const active = events.some((e) => e.kind === kind && e.startWeek <= week && e.endWeek >= week && (e.district === null || e.district === streetId));
      const id = `${kind}:${streetId}`;
      for (const [other, old] of shown) if (other.startsWith(kind) && (!active || other !== id)) { removeStreetEvent(old); shown.delete(other); }
      if (!active || shown.has(id)) continue;
      const dressing = buildStreetEvent(kind, streetId);
      shown.set(id, dressing);
      group.add(dressing);
    }
  }

  return {
    group,
    anchors: { street: { position, target, fov: 22, tilt: { focus: 0.5, blur: 0.8 } } },
    update(state, view, dt) {
      dress(state, view);
      const inRoom = view.camera === 'counter';
      open = view.lowDetail || first ? Number(inRoom) : THREE.MathUtils.clamp(open + (inRoom ? dt : -dt) / FOLD_SECONDS, 0, 1);
      first = false;
      const room = THREE.MathUtils.smootherstep(open, 0, 1);
      if (street) street.fold.group.position.y = -street.fold.drop * room;
      sky.update({ ...view, room });
      if (group.parent instanceof THREE.Scene) {
        group.parent.background = sky.background;
        group.parent.fog = sky.fog;
      }
      const soaked = view.weather === 'rain' ? 1 : view.weather === 'snow' ? 0.5 : 0;
      wet += (soaked - wet) * Math.min(1, dt * 0.8 + (view.time < 0.5 ? 1 : 0));
      if (street) {
        street.road.roughness = 0.78 - wet * 0.56;
        street.road.color.setScalar(1 - wet * 0.32);
      }
      glow.begin();
      if (street) {
        const { group: fold, marks } = street.fold;
        for (const mark of marks) if (mark.kind === 'pool' && mark.matrix.elements[13] + fold.position.y > -0.2) glow.push(risen.copy(mark.matrix).premultiply(shift.makeTranslation(0, fold.position.y, 0)), mark.w, mark.d, 0xffb45e);
      }
      traffic.update(dt, view.night, glow);
      glow.end(view.night);
      people.update(dt, view.weather, view.night, traffic);
      birds.update(dt, view.time, view.night, people.positions);
      weather.update(view.season, view.weather, view.night, view.time, room);
      const drift = view.lowDetail ? 0 : Math.sin(view.time * 0.11);
      position.set(base.x + drift * 1.4, base.y, base.z - drift * 1.1);
    },
    onEvent(event) {
      if (event.type === 'stateReplaced') first = true;
    },
    dispose() {
      for (const old of shown.values()) removeStreetEvent(old);
      season.forEach(disposeGroup);
      street?.dispose();
      for (const part of [sky, traffic, people, birds, weather, glow]) part.dispose();
      group.removeFromParent();
    },
  };
}
