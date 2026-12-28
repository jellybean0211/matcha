import * as THREE from 'three';
import { makeRandom, pick } from '../../rng';
import { CityBatch, fxMaterial, toColor } from './cityBatch';
import { VIADUCT } from './features';
import type { GlowLayer } from './glow';
import { BUS_STOP_X, CROSSING_X } from './street';
import { type VehicleKind, VEHICLES, wheelGeometry } from './vehicles';

const ROAD_Y = -0.4, EDGE = 96;
interface Car { kind: VehicleKind; x: number; z: number; y: number; dir: 1 | -1; speed: number; cruise: number; paint: number; roll: number; wait: number; served: boolean; parked: boolean }
interface Lane { z: number; dir: 1 | -1; cars: Car[] }
const GAP = 4.5;

/** Two lanes that keep to the right, plus parked cars. Cars keep their distance and stop for people on the crossing. */
export class Traffic {
  readonly group = new THREE.Group();
  /** Set by the pedestrians: someone is on the crossing or about to step onto it. */
  crossingBusy = false;
  private fx = fxMaterial(0.24);
  private meshes = new Map<VehicleKind, THREE.InstancedMesh>();
  private wheels: THREE.InstancedMesh;
  private lanes: Lane[] = [{ z: 14.1, dir: -1, cars: [] }, { z: 17.9, dir: 1, cars: [] }];
  private parked: Car[] = [];
  private train: Car | null = null;
  private rand = makeRandom(4242);
  private m = new THREE.Matrix4();
  private world = new THREE.Matrix4();
  private spin = new THREE.Matrix4();
  private light = new THREE.Matrix4();

  constructor(lowDetail: boolean) {
    const capacity = 12;
    for (const kind of Object.keys(VEHICLES) as VehicleKind[]) {
      const b = new CityBatch();
      VEHICLES[kind].build(b);
      const mesh = new THREE.InstancedMesh(b.bake(), this.fx.material, kind === 'train' ? 1 : capacity);
      mesh.setColorAt(0, toColor(0xffffff));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.meshes.set(kind, mesh);
      this.group.add(mesh);
    }
    this.wheels = new THREE.InstancedMesh(wheelGeometry(), this.fx.material, 140);
    this.wheels.setColorAt(0, toColor(0xffffff));
    this.wheels.frustumCulled = false;
    this.group.add(this.wheels);
    this.fill(lowDetail);
  }
  private make(kind: VehicleKind, x: number, z: number, dir: 1 | -1, parked = false): Car {
    const cruise = kind === 'bus' ? 9 : 10 + this.rand() * 5;
    return { kind, x, z, y: ROAD_Y, dir, speed: parked ? 0 : cruise, cruise, paint: pick(VEHICLES[kind].paints, this.rand()), roll: 0, wait: 0, served: false, parked };
  }
  private fill(lowDetail: boolean): void {
    const rolling: VehicleKind[][] = [['hatch', 'camper', 'taxi', 'van'], ['pickup', 'bus', 'hatch', 'taxi']];
    this.lanes.forEach((lane, i) => rolling[i].slice(0, lowDetail ? 2 : 4).forEach((kind, k) => lane.cars.push(this.make(kind, -78 + k * 46 + i * 14, lane.z, lane.dir))));
    for (const [kind, x, side] of [['hatch', -24, 0], ['pickup', -48, 0], ['taxi', 27, 0], ['camper', 51, 0], ['van', -2, 1], ['hatch', 12, 1], ['hatch', -18, 1], ['taxi', -52, 1], ['pickup', 58, 1]] as const) {
      this.parked.push(this.make(kind, x, side ? 21.9 : 10.1, side ? 1 : -1, true));
    }
  }
  setDistrict(id: number): void {
    this.train = id === 9 ? { ...this.make('train', -160, VIADUCT.z, 1), y: VIADUCT.y - 0.15, cruise: 22, speed: 22 } : null;
  }
  private drive(lane: Lane, dt: number): void {
    const { cars, dir } = lane;
    for (const car of cars) {
      const half = VEHICLES[car.kind].length / 2;
      let room = 999;
      for (const other of cars) {
        if (other === car) continue;
        const ahead = (other.x - car.x) * dir;
        if (ahead > 0) room = Math.min(room, ahead - half - VEHICLES[other.kind].length / 2);
      }
      const toLine = (CROSSING_X - car.x) * dir - half - 4;
      if (this.crossingBusy && toLine > -1.5) room = Math.min(room, Math.max(0, toLine + GAP));
      if (car.kind === 'bus' && !car.served) {
        const toStop = (BUS_STOP_X - car.x) * dir;
        if (toStop > 0) room = Math.min(room, toStop + GAP);
        if (toStop > 0 && toStop < 0.8) { car.wait += dt; if (car.wait > 4) { car.served = true; car.wait = 0; } }
      }
      const target = Math.min(car.cruise, Math.max(0, (room - GAP) * 1.3));
      car.speed += THREE.MathUtils.clamp(target - car.speed, -26 * dt, 6 * dt);
      car.x += car.speed * dir * dt;
      car.roll += (car.speed * dt) / VEHICLES[car.kind].wheelRadius;
      if (car.x * dir > EDGE) {
        const back = Math.min(-EDGE, ...cars.filter((c) => c !== car).map((c) => c.x * dir - 22));
        Object.assign(car, { x: Math.max(-EDGE - 60, back) * dir, speed: car.cruise, served: false, paint: pick(VEHICLES[car.kind].paints, this.rand()) });
      }
    }
  }
  /** Room in both lanes for somebody who wants to cross. */
  clearToCross(): boolean {
    return this.lanes.every((lane) => lane.cars.every((c) => {
      const d = (CROSSING_X - c.x) * lane.dir;
      // A car that stopped for you is clear too, or both sides wait forever.
      return d < -9 || d > 12 + c.speed * 1.6 || (c.speed < 0.5 && d > VEHICLES[c.kind].length / 2 + 2);
    }));
  }
  update(dt: number, night: number, glow: GlowLayer): void {
    this.fx.uniforms.uNight.value = night;
    for (const lane of this.lanes) this.drive(lane, dt);
    if (this.train) {
      this.train.x += this.train.speed * dt;
      if (this.train.x > 220) this.train.x = -260;
    }
    for (const mesh of this.meshes.values()) mesh.count = 0;
    this.wheels.count = 0;
    for (const lane of this.lanes) for (const car of lane.cars) this.draw(car, glow, night);
    for (const car of this.parked) this.draw(car, glow, night);
    if (this.train) this.draw(this.train, glow, night);
    for (const mesh of [...this.meshes.values(), this.wheels]) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }
  private draw(car: Car, glow: GlowLayer, night: number): void {
    const mesh = this.meshes.get(car.kind)!, model = VEHICLES[car.kind], i = mesh.count++;
    const bounce = car.parked ? 0 : Math.sin(car.roll * 0.9) * 0.02;
    this.world.makeRotationY(car.dir === 1 ? 0 : Math.PI).setPosition(car.x, car.y + bounce, car.z);
    mesh.setMatrixAt(i, this.world);
    mesh.setColorAt(i, toColor(car.paint));
    for (const [wx, wz] of model.wheels) for (const s of [-1, 1]) {
      const n = this.wheels.count++;
      this.m.copy(this.world).multiply(this.spin.makeRotationZ(-car.roll)).setPosition(car.x + wx * car.dir, car.y + model.wheelRadius, car.z + s * wz);
      this.m.scale(SCALE.setScalar(model.wheelRadius));
      this.wheels.setMatrixAt(n, this.m);
      this.wheels.setColorAt(n, toColor(0xffffff));
    }
    if (car.parked || night < 0.02 || car.kind === 'train') return;
    glow.push(this.light.makeTranslation(car.x + car.dir * (model.length / 2 + 5.5), -0.33, car.z), 13, 6.5, 0xfff0c8, 1.2);
    glow.push(this.light.makeTranslation(car.x - car.dir * (model.length / 2 + 1), -0.33, car.z), 5, 4.5, 0xff3020, 0.7);
  }
  dispose(): void {
    for (const mesh of [...this.meshes.values(), this.wheels]) { mesh.geometry.dispose(); mesh.dispose(); }
    this.fx.material.dispose();
  }
}
const SCALE = new THREE.Vector3();
