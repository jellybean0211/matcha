/** Everything pinned to people in the room: order bubbles and rising takings. */
import type { Customer, PickId, ShiftState } from '../../contract';
import { SHIFT } from '../../data';
import { build, setAttr, setClass, setHtml, setStyle, show } from './dom';
import { drinkIcon, icon } from './icons';
import { isComplete, patienceLeft, stageOf, trayOf } from './model';
import { type Box, covered, type Point } from './place';
import type { Scene } from './scene';

/** Bubble centre, measured from the top of the head in bubble sizes. The first free one wins. */
const SPOTS: readonly Point[] = [{ x: 0, y: -0.72 }, { x: -0.62, y: -0.6 }, { x: 0.62, y: -0.6 }, { x: 0, y: -1.35 }, { x: -0.95, y: 0.05 }, { x: 0.95, y: 0.05 }, { x: -0.8, y: -1.3 }, { x: 0.8, y: -1.3 }];
const SIZE = 54, SMALL = 36, SETTLE_SECONDS = 0.2, FLOAT_SECONDS = 1.3;

interface Bubble { el: HTMLElement; ref: ReturnType<typeof build>['ref']; size: number; spot: number; head: Point | null }

export function createBubbles(scene: Scene) {
  const layer = build('<div class="bubbles" aria-hidden="true"></div>').el;
  const bubbles = new Map<number, Bubble>();
  const floats: { el: HTMLElement; left: number }[] = [];
  let settle = 0;

  function make(c: Customer): Bubble {
    const { el, ref } = build(`
      <div class="bubble">
        <svg class="ring" viewBox="0 0 54 54"><circle cx="27" cy="27" r="23"/><circle cx="27" cy="27" r="23" pathLength="100" data-ref="ring"/></svg>
        <span class="bubble-art" data-ref="art"></span>
      </div>`);
    layer.append(el);
    const b: Bubble = { el, ref, size: SIZE, spot: 0, head: null };
    bubbles.set(c.id, b);
    settle = 0;
    return b;
  }
  function look(b: Bubble, c: Customer, s: ShiftState): void {
    const stage = stageOf(c), chore = s.chores.find((x) => x.kind === 'take-order' && x.customerId === c.id);
    const tray = trayOf(s, c.id), drink = tray >= 0 ? s.trays[tray].drink : null, left = patienceLeft(c);
    const kind = c.stage === 'dialogue' ? 'talk' : stage === 'queueing' ? 'chair' : stage === 'ordering' ? (chore ? 'hand' : 'dots') : 'order';
    b.size = kind === 'chair' || kind === 'dots' ? SMALL : SIZE;
    setHtml(b.ref('art'), kind === 'order' ? drinkIcon(c.order) : icon(kind));
    setStyle(b.el, '--size', `${b.size}px`);
    setAttr(b.ref('ring'), 'stroke-dasharray', `${Math.round(left * 100)} 200`);
    setAttr(b.el, 'data-kind', kind);
    setClass(b.el, 'is-low', left < SHIFT.patienceLowAt);
    setClass(b.el, 'is-making', Boolean(drink));
    setClass(b.el, 'is-ready', Boolean(drink && isComplete(drink)));
  }
  const boxOf = (b: Bubble, spot: number): [number, number, number, number] => {
    const { x, y } = SPOTS[spot], h = b.head!;
    return [h.x + x * b.size - b.size / 2, h.y + y * b.size - b.size / 2, b.size, b.size];
  };
  /** Bubbles slide off their own guest's head only when they would hide someone else. */
  function spread(s: ShiftState): void {
    const taken: Box[] = [], me = scene.at('player');
    if (me) taken.push(scene.person(me, 1.5));
    const people = [...bubbles].flatMap(([id, b]) => (b.head ? [{ id, box: scene.person(b.head, 3) }] : []));
    for (const c of s.customers) {
      if (bubbles.has(c.id) || c.stage === 'gone') continue;
      const p = scene.at(`customer:${c.id}`);
      if (p) taken.push(scene.person(p, 3));
    }
    for (const [id, b] of bubbles) {
      if (!b.head) continue;
      const others = [...taken, ...people.filter((p) => p.id !== id).map((p) => p.box)];
      const cost = SPOTS.map((_, i) => covered(...boxOf(b, i), others) + i * 0.12 - (i === b.spot ? 0.3 : 0));
      b.spot = cost.indexOf(Math.min(...cost));
      const [x, y, w, h] = boxOf(b, b.spot);
      taken.push({ x, y, w, h, weight: 6 });
    }
  }
  return {
    el: layer,
    clear() {
      for (const b of [...bubbles.values(), ...floats]) b.el.remove();
      bubbles.clear(); floats.length = 0;
    },
    /** A result that rises from where it happened. */
    float(text: string, tone: 'good' | 'ok' | 'bad', at: PickId) {
      const p = scene.at(at);
      if (!p) return;
      const el = build(`<span class="float is-${tone}"></span>`).el;
      el.textContent = text;
      el.style.left = `${Math.round(p.x)}px`;
      el.style.top = `${Math.round(p.y - 34)}px`;
      layer.append(el);
      floats.push({ el, left: FLOAT_SECONDS });
    },
    update(s: ShiftState, dt: number) {
      for (const c of s.customers) {
        const stage = stageOf(c), wants = stage === 'queueing' || stage === 'ordering' || stage === 'waiting' || c.stage === 'dialogue';
        if (!wants) { bubbles.get(c.id)?.el.remove(); bubbles.delete(c.id); continue; }
        const b = bubbles.get(c.id) ?? make(c);
        look(b, c, s);
        b.head = scene.at(`customer:${c.id}`);
        show(b.el, b.head !== null);
      }
      for (const [id, b] of bubbles) if (!s.customers.some((c) => c.id === id)) { b.el.remove(); bubbles.delete(id); }
      if ((settle -= dt) <= 0) { settle = SETTLE_SECONDS; spread(s); }
      for (const b of bubbles.values()) {
        if (!b.head) continue;
        const [x, y] = boxOf(b, b.spot);
        setStyle(b.el, 'transform', `translate(${Math.round(x)}px, ${Math.round(y)}px)`);
        setAttr(b.el, 'data-spot', String(b.spot));
      }
      for (let i = floats.length - 1; i >= 0; i--) if ((floats[i].left -= dt) <= 0) floats.splice(i, 1)[0].el.remove();
    },
  };
}
