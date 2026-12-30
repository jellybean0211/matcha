/** The furniture the player placed: models, click boxes, floor cells and the preview while decorating. */
import * as THREE from 'three';
import type { DecorGhost, FurnitureKind, GameState, GridCell, PickId, PlacedItem, WorldView } from '../../contract';
import { buildParts, disposeGroup, PALETTE } from '../../bricks';
import { cellAt, cellCenter, FURNITURE, GRID, itemCells, levelOfItem } from '../../floor';
import { MODELS } from './furnitureModels';
import { type Room } from './layout';
import type { Puffs } from './particles';

interface Piece { item: PlacedItem; group: THREE.Group; animated: THREE.Group; animate: ((time: number, dt: number) => void) | null; hits: THREE.Mesh[]; age: number }
const UNIT = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
/** Never drawn, still found by a ray. */
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });
export function hitBox(pick: PickId, x: number, y: number, z: number, w: number, h: number, d: number): THREE.Mesh {
  const mesh = new THREE.Mesh(UNIT, HIDDEN);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  mesh.userData.pick = pick;
  return mesh;
}
function centre(item: Pick<PlacedItem, 'kind' | 'col' | 'row' | 'rot'>): { x: number; z: number } {
  const { w, d } = FURNITURE[item.kind], turned = item.rot % 2 === 1, at = cellCenter(item);
  return { x: at.x + (turned ? d : w) - 1, z: at.z + (turned ? w : d) - 1 };
}
function glowTexture(): THREE.Texture {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x - 31.5, y - 31.5) / 31.5, v = Math.round(255 * Math.max(0, 1 - r) ** 1.8);
    data.set([v, v, v, 255], (y * n + x) * 4);
  }
  const t = new THREE.DataTexture(data, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
/** Soft pools of lamp light on the floor. Real lights would be too many. */
export class Pools {
  readonly group = new THREE.Group();
  private readonly texture = glowTexture();
  private readonly geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private readonly material = new THREE.MeshBasicMaterial({ map: this.texture, color: 0xffb05c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  add(x: number, z: number, r: number, parent: THREE.Object3D = this.group): THREE.Mesh {
    const m = new THREE.Mesh(this.geometry, this.material);
    m.position.set(x, 0.085, z);
    m.scale.setScalar(r);
    m.renderOrder = 1;
    parent.add(m);
    return m;
  }
  update(night: number): void {
    this.material.opacity = night * 0.42;
    this.material.visible = night > 0.01;
  }
  dispose(): void { this.texture.dispose(); this.geometry.dispose(); this.material.dispose(); }
}

/** What a higher level adds under and around a piece. */
function finery(item: PlacedItem): THREE.Group {
  const { w, d, seats } = FURNITURE[item.kind], gold = levelOfItem(item) > 2, wide = w * GRID.cell - 0.1, deep = d * GRID.cell - 0.1;
  return buildParts((b) => {
    b.block(0, 0.02, 0, wide, 0.06, deep, { color: gold ? PALETTE.gold : PALETTE.cream, finish: gold ? 'metal' : 'matte' });
    b.block(0, 0.05, 0, wide - 0.3, 0.06, deep - 0.3, { color: gold ? 0x8f2f4a : PALETTE.matchaDeep, finish: 'matte' });
    b.block(0, 0.08, 0, wide - 0.7, 0.05, deep - 0.7, { color: gold ? 0xb5476a : PALETTE.matcha, finish: 'matte' });
    // Guests cover the rug, so the table wears its level too.
    if (seats.length) {
      const cloth = gold ? 0x8f2f4a : PALETTE.cream, trim = gold ? PALETTE.gold : PALETTE.matcha, long = d > 1 ? 3.2 : 1.7;
      b.block(0, 2.3, 0, 1.72, 0.07, long, { color: trim, finish: gold ? 'metal' : 'matte' });
      b.block(0, 2.33, 0, 1.5, 0.07, long - 0.22, { color: cloth, finish: 'matte' });
      for (const z of [-1, 1]) b.block(0, 1.9, z * (long / 2 + 0.02), 1.5, 0.45, 0.06, { color: cloth, finish: 'matte' });
    }
    if (!gold) return;
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.sphere(x * (wide / 2 - 0.12), 0.16, z * (deep / 2 - 0.12), 0.13, { color: PALETTE.gold });
    if (seats.length) { b.round(0.45, 2.34, 0.2, 0.1, 0.34, { color: PALETTE.cream, segments: 10 }); b.round(0.45, 2.68, 0.2, 0.05, 0.16, { color: 0xffb347, rTop: 0, finish: 'neon', segments: 8 }); }
  }, { mode: 'all' });
}
export class Decor {
  readonly group = new THREE.Group();
  private readonly pieces = new Map<string, Piece>();
  private readonly templates = new Map<FurnitureKind, THREE.Group>();
  private readonly cells: THREE.InstancedMesh;
  private readonly grid: THREE.LineSegments;
  private readonly marks: THREE.InstancedMesh;
  private readonly markMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false });
  private readonly ghostMaterial = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.72, roughness: 0.5 });
  private readonly ghosts = new Map<FurnitureKind, THREE.Group>();
  private first = true;
  constructor(private readonly room: Room, private readonly pools: Pools, private readonly puffs: Puffs, private readonly personAt: (id: PickId) => { x: number; z: number } | null) {
    const tile = new THREE.PlaneGeometry(GRID.cell, GRID.cell).rotateX(-Math.PI / 2), m = new THREE.Matrix4();
    this.cells = new THREE.InstancedMesh(tile, HIDDEN, GRID.cols * GRID.rows);
    this.cells.userData.picks = [];
    for (let row = 0; row < GRID.rows; row++) for (let col = 0; col < GRID.cols; col++) {
      const p = cellCenter({ col, row }), i = row * GRID.cols + col;
      this.cells.setMatrixAt(i, m.makeTranslation(p.x, 0.01, p.z));
      this.cells.userData.picks[i] = `cell:${col}:${row}` satisfies PickId;
    }
    const lines: number[] = [], x0 = -13, x1 = 13, z0 = GRID.originZ + GRID.firstFreeRow * 2 - 1, z1 = GRID.originZ + GRID.lastFreeRow * 2 + 1;
    for (let x = x0; x <= x1; x += 2) lines.push(x, 0.05, z0, x, 0.05, z1);
    for (let z = z0; z <= z1; z += 2) lines.push(x0, 0.05, z, x1, 0.05, z);
    this.grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)), new THREE.LineBasicMaterial({ color: PALETTE.matchaPale, transparent: true, opacity: 0.5 }));
    this.marks = new THREE.InstancedMesh(tile, this.markMaterial, 6);
    this.marks.frustumCulled = false;
    this.marks.renderOrder = 2;
    this.grid.visible = this.marks.visible = false;
    this.group.add(this.cells, this.grid, this.marks);
  }
  private template(kind: FurnitureKind): THREE.Group {
    let t = this.templates.get(kind);
    if (!t) this.templates.set(kind, (t = buildParts((b) => MODELS[kind].build(b), { mode: 'all' })));
    return t;
  }
  private add(item: PlacedItem, age: number): Piece {
    const model = MODELS[item.kind], group = new THREE.Group(), animated = new THREE.Group();
    group.add(this.template(item.kind).clone(), animated);
    const piece: Piece = { item, group, animated, animate: model.extras?.(animated, (Number(item.id.replace(/\D/g, '')) * 1.7) % 6) ?? null, hits: [], age };
    if (levelOfItem(item) > 1) group.add(finery(item));
    if (model.glow) this.pools.add(0, 0, model.glow.r, group);
    this.place(piece, item);
    this.group.add(group);
    return piece;
  }
  private place(piece: Piece, item: PlacedItem): void {
    const { x, z } = centre(item), { height } = MODELS[item.kind], spec = FURNITURE[item.kind];
    piece.item = item;
    piece.group.position.set(x, 0, z);
    piece.group.rotation.y = (item.rot * Math.PI) / 2;
    for (const h of piece.hits) h.removeFromParent();
    const cells = itemCells(item), chairs = this.room.seats.filter((s) => s.itemId === item.id);
    piece.hits = cells.map((c) => {
      const p = cellCenter(c), seat = chairs.find((s) => s.cell.col === c.col && s.cell.row === c.row);
      return hitBox(`furniture:${item.id}`, p.x, 0, p.z, 1.9, seat ? 1.35 : height, spec.group === 'seating' ? 1.8 : 1.9);
    });
    this.group.add(...piece.hits);
  }
  private remove(piece: Piece): void {
    for (const h of piece.hits) h.removeFromParent();
    disposeGroup(piece.animated);
    piece.group.removeFromParent();
  }
  private sync(): void {
    const seen = new Set<string>();
    for (const item of this.room.layout.items) {
      if (!(item.kind in MODELS)) continue;
      seen.add(item.id);
      const old = this.pieces.get(item.id);
      if (old && old.item.kind === item.kind && levelOfItem(old.item) === levelOfItem(item)) {
        const moved = old.item.col !== item.col || old.item.row !== item.row || old.item.rot !== item.rot;
        this.place(old, item);
        if (moved) old.age = 0;
      } else {
        if (old) this.remove(old);
        this.pieces.set(item.id, this.add(item, this.first || old ? 9 : 0));
      }
    }
    for (const [id, piece] of this.pieces) if (!seen.has(id)) { this.remove(piece); this.pieces.delete(id); }
    this.first = false;
  }
  /** The next layout appears without the drop animation. */
  reset(): void { this.first = true; }
  private ghost(kind: FurnitureKind): THREE.Group {
    let g = this.ghosts.get(kind);
    if (g) return g;
    g = new THREE.Group();
    const parts = buildParts((b) => MODELS[kind].build(b), { mode: 'all' });
    MODELS[kind].extras?.(g, 0)(1, 0);
    g.add(parts);
    g.traverse((o) => { if (o instanceof THREE.Mesh) { o.material = this.ghostMaterial; o.castShadow = false; } });
    this.ghosts.set(kind, g);
    this.group.add(g);
    return g;
  }
  /** Tiles under the pointer: a free one invites to build, furniture shows its whole place. */
  private hovered(id: PickId | null | undefined): GridCell[] {
    const [kind, a, c] = (id ?? '').split(':');
    if (kind === 'furniture') return this.pieces.has(a) ? itemCells(this.pieces.get(a)!.item) : [];
    if (kind === 'staff' || kind === 'player' || kind === 'helper') { const p = this.personAt(id!); return p ? [cellAt(p.x, p.z)] : []; }
    return kind === 'cell' ? [{ col: Number(a), row: Number(c) }] : [];
  }
  private preview(ghost: DecorGhost | null, view: WorldView, hover: PickId | null | undefined): void {
    for (const g of this.ghosts.values()) g.visible = false;
    this.grid.visible = ghost !== null;
    const under = ghost ? [] : this.hovered(hover);
    this.marks.visible = ghost !== null || under.length > 0;
    this.markMaterial.opacity = ghost ? 0.45 : 0.42 + Math.sin(view.time * 6) * 0.1;
    if (!ghost) { if (under.length) this.mark(under.slice(0, 6), 0xffe27a); return; }
    const { kind } = ghost;
    if (!kind) { this.mark([ghost], 0x86d04a); return; }
    if (!(kind in MODELS)) return;
    const piece = { ...ghost, kind }, g = this.ghost(kind), color = ghost.valid ? 0x86d04a : 0xe0452f, { x, z } = centre(piece);
    g.visible = true;
    g.position.set(x, 0.12 + Math.sin(view.time * 4) * 0.05, z);
    g.rotation.y = (ghost.rot * Math.PI) / 2;
    this.ghostMaterial.color.setHex(color);
    this.ghostMaterial.emissive.setHex(color).multiplyScalar(0.25);
    this.mark(itemCells({ ...piece, id: '' }), color);
  }
  private mark(cells: GridCell[], color: number): void {
    const m = new THREE.Matrix4();
    this.markMaterial.color.setHex(color);
    this.marks.count = cells.length;
    cells.forEach((c, i) => { const p = cellCenter(c); this.marks.setMatrixAt(i, m.makeTranslation(p.x, 0.07, p.z)); });
    this.marks.instanceMatrix.needsUpdate = true;
  }
  update(state: Readonly<GameState>, view: WorldView, dt: number, layoutChanged: boolean): void {
    if (layoutChanged) this.sync();
    const ghost = state.view.ghost ?? null;
    for (const p of this.pieces.values()) {
      const before = p.age;
      p.age += dt;
      const t = Math.min(1, p.age / 0.42), fall = view.lowDetail ? 0 : (1 - t) ** 2 * 3.2;
      p.group.position.y = fall;
      const squash = t >= 1 ? Math.max(0, 1 - (p.age - 0.42) * 5) * Math.sin((p.age - 0.42) * 30) * 0.06 : 0;
      p.group.scale.set(1 + squash, 1 - squash, 1 + squash);
      if (before < 0.42 && p.age >= 0.42 && !view.lowDetail) for (let i = 0; i < 9; i++) this.puffs.emit(p.group.position.x + Math.cos(i * 0.7) * 1.3, 0.2, p.group.position.z + Math.sin(i * 0.7) * 1.3, 0.5, 0.8, 0.3, 0xcfc8b8, 0.7);
      p.group.visible = ghost?.itemId !== p.item.id;
      p.animate?.(view.time, dt);
    }
    this.preview(ghost, view, state.view.hover);
  }
  top(id: string): THREE.Vector3 | null {
    const p = this.pieces.get(id);
    return p ? p.group.position.clone().setY(MODELS[p.item.kind].height + 0.4) : null;
  }
  dispose(): void {
    for (const p of this.pieces.values()) this.remove(p);
    for (const g of [...this.templates.values(), ...this.ghosts.values()]) disposeGroup(g);
    this.cells.dispose();
    this.marks.dispose();
    this.cells.geometry.dispose();
    this.grid.geometry.dispose();
    (this.grid.material as THREE.Material).dispose();
    this.markMaterial.dispose();
    this.ghostMaterial.dispose();
  }
}
