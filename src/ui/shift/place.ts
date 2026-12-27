/** Finds room for a floating panel so that it hides neither people nor other panels. Screen pixels. */
export interface Box { x: number; y: number; w: number; h: number; weight: number }
export interface Point { x: number; y: number }

export function covered(x: number, y: number, w: number, h: number, boxes: readonly Box[]): number {
  let cost = 0;
  for (const b of boxes) {
    const dx = Math.min(x + w, b.x + b.w) - Math.max(x, b.x), dy = Math.min(y + h, b.y + b.h) - Math.max(y, b.y);
    if (dx > 0 && dy > 0) cost += b.weight * (0.25 + (dx * dy) / (b.w * b.h));
  }
  return cost;
}
const TOP = 58, EDGE = 10, STAY_BONUS = 14;
const clampTo = (v: number, lo: number, hi: number) => Math.min(Math.max(lo, hi), Math.max(lo, v));

/** The nearest free place to `near`. A panel that still has a fair place does not move. */
export function findSpot(w: number, h: number, near: Point, boxes: readonly Box[], now: Point | null): Point {
  const fit = (x: number, y: number): Point => ({ x: clampTo(x, EDGE, innerWidth - w - EDGE), y: clampTo(y, TOP, innerHeight - h - EDGE) });
  const cost = (p: Point) => 100 * covered(p.x, p.y, w, h, boxes) + Math.hypot(p.x + w / 2 - near.x, p.y + h / 2 - near.y) / 10;
  let best = fit(near.x + 60, near.y - h - 60), low = cost(best);
  for (const gap of [40, 90, 150, 230, 330]) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, p = fit(near.x + Math.cos(a) * (w / 2 + gap) - w / 2, near.y + Math.sin(a) * (h / 2 + gap) - h / 2), c = cost(p);
      if (c < low) { low = c; best = p; }
    }
  }
  if (now) {
    const stay = fit(now.x, now.y);
    if (cost(stay) < low + STAY_BONUS) return stay;
  }
  return { x: Math.round(best.x), y: Math.round(best.y) };
}
