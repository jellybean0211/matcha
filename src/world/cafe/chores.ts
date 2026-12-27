/** Dirty tables, the washing-up pile, floor crumbs and the signs that ask the player to help. */
import * as THREE from 'three';
import type { Chore, GameState, PickId, WorldView } from '../../contract';
import { brickSign, buildParts, cached, disposeGroup, normalize, ownMaterial, PALETTE, solidMaterial } from '../../bricks';
import { hitBox } from './decor';
import { COUNTER, type Room, stationX, TABLE_TOP, YAW } from './layout';
import { type Crumbs, Emitter, type Puffs } from './particles';
import { makeServed, makeVessel } from './vessels';

const DIRT = 70;
interface Sign { group: THREE.Group; ring: THREE.Mesh<THREE.TorusGeometry>; id: number }

export class ChoreProps {
  readonly group = new THREE.Group();
  private readonly signs: Sign[] = [];
  /** One set of dishes and one click box per seat, in seat order. */
  private readonly tables: { hit: THREE.Object3D; mess: THREE.Group }[] = [];
  private readonly dirty: THREE.Group[] = [];
  private readonly ringMaterial = ownMaterial(0xa6e05a);
  private readonly dirt: THREE.InstancedMesh;
  private readonly suds = new Emitter();
  private dirtShown = -1;
  constructor(private readonly room: Room, private readonly crumbs: Crumbs, private readonly puffs: Puffs) {
    this.ringMaterial.emissive.setHex(0x6fae2c);
    for (let i = 0; i < 6; i++) {
      const v = makeVessel(i % 3 === 0 ? 'bowl' : 'cup');
      v.scale.setScalar(0.5);
      v.position.set(-10.35 + (i % 3) * 0.55, COUNTER.top + 0.1 + Math.floor(i / 3) * 0.42, COUNTER.z + 0.1 - (i % 2) * 0.2);
      v.rotation.set(0.12 * (i % 3), i, 0.1 * ((i % 2) - 0.5));
      this.dirty.push(v);
      this.group.add(v);
    }
    for (let i = 0; i < 6; i++) this.signs.push(this.makeSign());
    this.dirt = new THREE.InstancedMesh(cached('dirt', () => normalize(new THREE.BoxGeometry(0.22, 0.06, 0.16))), solidMaterial(0xb99a68), DIRT);
    const m = new THREE.Matrix4();
    for (let i = 0; i < DIRT; i++) this.dirt.setMatrixAt(i, m.makeRotationY(i).setPosition(-12.4 + ((i * 7.31) % 24.8), 0.06, -1.4 - ((i * 2.77) % 15)));
    this.dirt.count = 0;
    this.group.add(this.dirt);
  }
  /** Seats moved, so the dishes and click boxes have to follow. */
  private relay(): void {
    for (const t of this.tables) { t.hit.removeFromParent(); t.mess.visible = false; }
    this.room.seats.forEach((s, i) => {
      const spot = this.room.tableSpot(i), mess = this.tables[i]?.mess ?? this.makeMess(), hit = hitBox(`table:${i}`, spot.x, TABLE_TOP - 0.05, spot.z, 1.1, 0.5, 1.1);
      mess.position.copy(spot);
      mess.rotation.y = s.heading;
      this.tables[i] = { hit, mess };
      this.group.add(hit, mess);
    });
    this.tables.length = this.room.seats.length;
  }
  private makeMess(): THREE.Group {
    const mess = new THREE.Group(), cup = makeServed('cup', 'matcha-latte', 0.5), bowl = makeVessel('bowl');
    cup.position.set(-0.3, 0.3, 0.05);
    cup.rotation.z = 1.5;
    bowl.scale.setScalar(0.42);
    bowl.position.set(0.32, 0.02, 0.1);
    mess.add(cup, bowl, buildParts((b) => {
      b.block(0, 0.01, -0.3, 0.45, 0.05, 0.36, { color: PALETTE.cream, rot: [0, 0.5, 0] });
      b.round(-0.5, 0.01, 0.25, 0.26, 0.02, { color: 0xb7d38a, segments: 14 });
      for (let k = 0; k < 8; k++) b.block(Math.cos(k * 2.4) * 0.5, 0.01, Math.sin(k * 2.4) * 0.5, 0.1, 0.06, 0.1, { color: 0xc99a5a });
    }, { mode: 'all' }));
    mess.visible = false;
    return mess;
  }
  private makeSign(): Sign {
    const group = new THREE.Group();
    const body = buildParts((b) => {
      b.round(0, 0, -0.08, 0.62, 0.16, { color: PALETTE.black, rot: [Math.PI / 2, 0, 0], segments: 26 });
      b.round(0, 0, 0.08, 0.62, 0.02, { color: PALETTE.black, rot: [-Math.PI / 2, 0, 0], segments: 26 });
      b.at(0, 0, 0.09, 0, () => brickSign(b, '!', 0, -0.33, 0, { height: 0.66, color: PALETTE.matchaPale, finish: 'neon', depth: 0.1 }));
    }, { mode: 'all' });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 8, 40), this.ringMaterial);
    ring.rotation.z = Math.PI / 2;
    group.add(body, ring);
    group.visible = false;
    this.group.add(group);
    return { group, ring, id: -1 };
  }
  private place(chore: Chore, state: Readonly<GameState>, out: THREE.Vector3): void {
    if (chore.kind === 'wash-up') out.set(stationX('sink'), 5.6, COUNTER.z);
    else {
      const seat = chore.kind === 'clear-table' ? chore.tableId : state.shift?.customers.find((c) => c.id === chore.customerId)?.tableId ?? null;
      this.room.tableSpot(seat ?? 0, out).setY(chore.kind === 'clear-table' ? 4.1 : 4.6);
    }
  }
  getPoint(id: PickId): THREE.Vector3 | null {
    if (id.startsWith('table:')) return this.tables[Number(id.slice(6))]?.hit.position.clone().setY(3.6) ?? null;
    const s = this.signs.find((x) => x.group.visible && x.id === Number(id.slice(6)));
    return s ? s.group.position.clone().add(new THREE.Vector3(0, 0.9, 0)) : null;
  }
  update(state: Readonly<GameState>, view: WorldView, dt: number, layoutChanged: boolean): void {
    if (layoutChanged) this.relay();
    const shift = state.shift;
    this.tables.forEach((t, i) => { t.mess.visible = shift?.tables[i]?.dirty ?? false; });
    const used = 6 - (shift?.cleanVessels ?? 6);
    this.dirty.forEach((v, i) => { v.visible = i < used; });
    const count = Math.round(DIRT * Math.min(1, Math.max(0, 1 - (shift?.cleanliness ?? 1)) * 1.4));
    if (count !== this.dirtShown) this.dirt.count = this.dirtShown = count;
    this.signs.forEach((s, i) => {
      const chore = shift?.chores[i];
      s.group.visible = !!chore?.active;
      if (!chore) return;
      s.id = chore.id;
      s.group.userData.pick = `chore:${chore.id}`;
      this.place(chore, state, s.group.position);
      s.group.position.y += Math.sin(view.time * 3 + i) * 0.1;
      s.group.rotation.y = YAW + Math.sin(view.time * 1.7 + i) * 0.25;
      const done = Math.min(1, Math.max(0, chore.progress));
      s.ring.visible = chore.active;
      if (chore.active) {
        // A torus cannot be drawn partly by index range, so the arc is rebuilt in coarse steps.
        const step = Math.max(1, Math.round(done * 40));
        if (s.ring.userData.step !== step) {
          s.ring.geometry.dispose();
          s.ring.geometry = new THREE.TorusGeometry(0.72, 0.07, 8, step, (step / 40) * Math.PI * 2);
          s.ring.userData.step = step;
        }
        if (chore.kind === 'wash-up') for (let k = this.suds.take(8, dt); k > 0; k--) this.puffs.emit(stationX('sink') - 0.5 + Math.random(), 3.4, COUNTER.z, 0.6, 0.7, 0.6, 0xe8f6ff, 1.2);
        if (chore.kind === 'clear-table' && this.suds.take(6, dt)) this.crumbs.emit(s.group.position.x, 2.6, s.group.position.z, (Math.random() - 0.5) * 2, 1.6, (Math.random() - 0.5) * 2, 0xc99a5a, 0.08, 0, 1);
      }
    });
  }
  dispose(): void {
    for (const s of this.signs) s.ring.geometry.dispose();
    this.ringMaterial.dispose();
    this.dirt.dispose();
    disposeGroup(this.group);
  }
}
