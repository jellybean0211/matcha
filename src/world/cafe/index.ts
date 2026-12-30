import * as THREE from 'three';
import type { GameEvent, PickId, WorldContext, WorldModule } from '../../contract';
import { TICK } from '../../data';
import { BrickBatch, disposeGroup, MinifigCrowd, PALETTE } from '../../bricks';
import { Parcels } from './parcels';
import { cellCenter } from '../../floor';
import { RoomCamera } from './camera';
import { ChoreProps } from './chores';
import { Decor, Pools } from './decor';
import { Dressing } from './dressing';
import { buildBase, buildCutaway, buildShell, ROOF_HIGH, ROOF_LOW, ShopGlass } from './exterior';
import { Finishes } from './finishes';
import { Guests } from './guests';
import { Room } from './layout';
import { RoomLights } from './lights';
import { Crumbs, Emitter, Puffs } from './particles';
import { PlayerView } from './player';
import { StaffCrew } from './staff';
import { Stations } from './stations';
import { Trays } from './trays';

const SHELL_LIFT = 34;

export function createCafe(ctx: WorldContext): WorldModule {
  const group = new THREE.Group(), front = new THREE.Group(), shell = new THREE.Group(), cutaway = new THREE.Group();
  const b = new BrickBatch();
  buildBase(b);
  front.add(b.build());
  buildShell(b);
  const glass = new ShopGlass();
  shell.add(b.build(), glass.group);
  buildCutaway(b);
  cutaway.add(b.build());

  const room = new Room(), camera = new RoomCamera(ctx.renderer.domElement);
  const crumbs = new Crumbs(ctx.lowDetail ? 160 : 320), puffs = new Puffs(ctx.lowDetail ? 80 : 220, ctx.renderer);
  const crowd = new MinifigCrowd(40), people = new THREE.Group();
  people.add(crowd.group);
  const lights = new RoomLights(), pools = new Pools(), finishes = new Finishes(), dressing = new Dressing({ front, lid: shell });
  const whereIs = (id: PickId): THREE.Vector3 | null => (id === 'player' ? player.position : staff.spot(id === 'helper' ? id : id.slice(6)));
  const decor = new Decor(room, pools, puffs, whereIs), stations = new Stations(puffs, pools), chores = new ChoreProps(room, crumbs, puffs);
  const parcels = new Parcels(), trays = new Trays(), player = new PlayerView(crowd);
  const guests = new Guests(room, crowd, people, crumbs, puffs, (i) => trays.views[i]?.group.position ?? new THREE.Vector3(0, 3, -18));
  const staff = new StaffCrew(room, crowd, puffs);
  group.add(front, shell, cutaway, finishes.group, people, lights.group, pools.group, decor.group, parcels.group, stations.group, trays.group, player.group, chores.group, crumbs.mesh, puffs.points);

  /** 0 closed building .. 1 open room. */
  let open = 0, wait = 0, first = true;
  let lastTick: number | null = null;
  let sparkle: string | null = null, posed = false;
  const chimney = new Emitter(), bowl = new Emitter();

  return {
    group,
    anchors: { counter: camera.anchor },
    update(state, view, dt) {
      const { tick } = state.clock;
      // Walks follow game time, so ?speed and test steps stay in step with the sim. A frozen harness clock falls back to real time.
      const gameDt = lastTick !== null && tick > lastTick ? (tick - lastTick) * TICK : tick === 0 ? dt : 0;
      lastTick = tick;

      const inside = view.camera === 'counter';
      wait = inside ? 0.35 : Math.max(0, wait - dt);
      if (first || view.lowDetail) open = inside ? 1 : 0;
      else if (inside) open = Math.min(1, open + dt / 0.7);
      else if (wait === 0) open = Math.max(0, open - dt / 0.75);
      first = false;
      shell.visible = open < 1;
      shell.position.y = SHELL_LIFT * open * open + (open > 0 && open < 0.2 && !inside ? Math.sin((open / 0.2) * Math.PI) * 0.35 : 0);
      cutaway.visible = open > 0;

      const layoutChanged = room.refresh(state.shift?.setup.layout ?? state.business.layout);
      finishes.update(room.layout);
      lights.update(view.night);
      pools.update(view.night);
      dressing.update(state, view);
      decor.update(state, view, dt, layoutChanged);
      parcels.update(state, dt, view.lowDetail);
      trays.remember(state);
      guests.update(state, view, dt, gameDt);
      staff.update(state, view, dt, gameDt, layoutChanged);
      player.update(state, view, dt, gameDt);
      crowd.update(dt);
      trays.update(state, view, dt, state.shift?.player ? player.hands : null);
      trays.group.visible = !state.view.portrait;
      stations.update(state, view, dt);
      chores.update(state, view, dt, layoutChanged);
      camera.update(inside, state.shift || state.view.portrait ? player.position : null, dt, !!state.view.portrait, view.lowDetail && !!state.view.portrait !== posed);
      posed = !!state.view.portrait;
      if (!inside && !view.lowDetail) {
        for (let i = chimney.take(3, dt); i > 0; i--) puffs.emit(1.6, ROOF_HIGH + 5.2, -12.6, 1.5, 1.6, 0.3, 0xe6eaea, 3);
        if (state.business.milestones.includes(75)) for (let i = bowl.take(6, dt); i > 0; i--) puffs.emit(9.4 + (Math.random() - 0.5) * 3, ROOF_LOW + 10.8, -8.4 + (Math.random() - 0.5) * 3, 1.4, 2, 0.3, 0xffffff, 2.6);
      }
      // The new piece only stands there once the layout is drawn.
      const spot = sparkle && decor.top(sparkle);
      if (spot) { crumbs.burst(spot, 26, [PALETTE.matcha, PALETTE.gold, PALETTE.cream], 7, 0.24, 0); sparkle = null; }
      crumbs.update(dt);
      puffs.update(dt);
    },
    onEvent(e: GameEvent, state) {
      guests.onEvent(e, state);
      if (e.type === 'kettleReady') stations.kettleReady();
      if (e.type === 'drinkBinned') crumbs.burst(stations.getPoint('bin')!, 18, [0x5f9a2c, 0x86b83c, PALETTE.cream], 5, 0.2, 2.5);
      if (e.type === 'stateReplaced') {
        staff.reset();
        player.reset();
        trays.reset();
        decor.reset();
        crumbs.clear();
        puffs.clear();
        lastTick = null;
        first = true;
      }
      const party = () => new THREE.Vector3(0, state.view.camera === 'counter' ? 8 : 12, state.view.camera === 'counter' ? -10 : 2);
      const cheer = (id: PickId, colors: number[], count = 46) => { const p = whereIs(id); if (p) crumbs.burst(new THREE.Vector3(p.x, 5.6, p.z), count, colors, 9, 0.26, 0); };
      if (e.type === 'staffCheered' && e.branchId === state.business.homeBranchId) { staff.cheer(e.role); cheer(`staff:${e.role}`, [PALETTE.gold, 0xfff3a8, PALETTE.cream], e.big ? 60 : 24); }
      if (e.type === 'purchase' && e.what === 'course') { player.cheer(); cheer('player', [PALETTE.matcha, PALETTE.gold, PALETTE.cream]); }
      if (e.type === 'furnitureSold') { const p = decor.top(e.id); if (p) crumbs.burst(p, 34, [PALETTE.gold, 0xc98a12], 8, 0.3, 0); }
      if ((e.type === 'purchase' && e.what === 'furniture') || e.type === 'furnitureUpgraded') sparkle = e.id;
      if (e.type === 'milestone') crumbs.burst(party(), 90, [PALETTE.matcha, PALETTE.gold, PALETTE.cream, 0xe86a8a], 13, 0.4, 0);
      if (e.type === 'purchase' && e.what === 'upgrade') crumbs.burst(party(), 40, [PALETTE.matcha, PALETTE.gold], 9, 0.32, 0);
    },
    getPoint(id: PickId) {
      const [kind, a, c] = id.split(':');
      if (kind === 'customer') return guests.headTop(Number(a));
      if (kind === 'player') return player.position ? player.position.clone().setY(5.6) : null;
      if (kind === 'staff') { const p = staff.spot(a); return p ? new THREE.Vector3(p.x, 5.4, p.z) : null; }
      if (kind === 'helper') { const p = staff.spot('helper'); return p ? new THREE.Vector3(p.x, 5.4, p.z) : null; }
      if (kind === 'table' || kind === 'chore') return chores.getPoint(id);
      if (kind === 'furniture') return decor.top(a);
      if (kind === 'tray') return trays.views[Number(a)]?.group.position.clone().add(new THREE.Vector3(0, 1.6, 0)) ?? null;
      if (kind === 'cell') { const p = cellCenter({ col: Number(a), row: Number(c) }); return new THREE.Vector3(p.x, 0, p.z); }
      return stations.getPoint(id);
    },
    dispose() {
      guests.reset();
      for (const part of [parcels, camera, trays, player, stations, chores, decor, finishes, pools, dressing, crowd, glass, crumbs, puffs]) part.dispose();
      disposeGroup(group);
    },
  };
}
