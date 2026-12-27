import * as THREE from 'three';
import type { DrinkInProgress, RecipeStep, VesselId } from '../../contract';
import { METERS } from '../../data';
import { LIQUID } from './vessels';

export interface Layer { color: THREE.Color; to: number }
export interface DrinkLook {
  level: number; layers: Layer[];
  /** Colour and pattern of the surface. */
  top: THREE.Color; swirl: number; foam: number; clump: number;
  powderColor: number; foamColor: number;
  /** Dry powder still lying on top, 0..1. */
  mound: number;
  ice: boolean; sesame: boolean;
  /** Fill line for the running water or pour step. */
  line: { low: number; high: number } | null;
  spill: number; hot: boolean; tea: boolean;
}
const WEIGHT: Partial<Record<string, number>> = { water: 1, milk: 1.1, strawberry: 0.55, ice: 0.32 };
const keyOf = (s: RecipeStep): string => ('item' in s ? s.item : s.kind);
const FULL: Record<VesselId, number> = { bowl: 0.64, cup: 0.84, glass: 0.82 };
const mix = (a: number | THREE.Color, b: number | THREE.Color, k: number): THREE.Color => new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(k, 0, 1));

/** `amounts[i]` is the last meter value seen for step i. State keeps only scores, so the view remembers fills itself. */
export function readDrink(drink: DrinkInProgress, amounts: readonly number[]): DrinkLook {
  const vessel = drink.vessel ?? 'cup';
  const hojicha = drink.steps.some((s) => s.kind === 'sift' && s.item === 'hojicha');
  const amount = (i: number) => amounts[i] ?? 0;
  const full = drink.steps.reduce((sum, s) => sum + (WEIGHT[keyOf(s)] ?? 0), 0) || 1;
  const step = FULL[vessel] / full;
  let level = 0, sift = 0, water = 0, whisk = 0, milkAfterTea = 0;
  const layers: Layer[] = [];
  let line: DrinkLook['line'] = null, underTea = 0, tea: Layer | null = null;
  const pour = (weight: number, value: number, target: number) => { level += step * weight * (value / target); };
  drink.steps.forEach((s, i) => {
    const running = i === drink.stepIndex && drink.meter !== null;
    const before = level;
    if (s.kind === 'sift') { sift = amount(i); underTea = level; }
    if (s.kind === 'whisk') whisk = amount(i);
    if (s.kind === 'finish' && s.item === 'ice' && drink.added.includes('ice')) {
      level += step * WEIGHT.ice!;
      const last = layers.at(-1);
      if (last) last.to = level;
    }
    if (s.kind === 'water' || s.kind === 'pour') {
      const target = METERS[s.kind].center, w = WEIGHT[keyOf(s)] ?? 1;
      pour(w, amount(i), target);
      if (running && drink.meter) line = { low: before + step * w * (drink.meter.bandLow / target), high: before + step * w * (drink.meter.bandHigh / target) };
      if (amount(i) > 0.002) {
        const layer = { color: new THREE.Color(s.kind === 'water' ? LIQUID.water : s.item === 'milk' ? LIQUID.milk : LIQUID.strawberry), to: level };
        layers.push(layer);
        if (s.kind === 'water') { water = amount(i); tea = layer; } else if (s.item === 'milk' && tea) milkAfterTea = amount(i);
      }
    }
  });
  const powder = hojicha ? LIQUID.powderHojicha : LIQUID.powderMatcha;
  const strength = Math.min(1.15, sift / METERS.sift.center), stirred = Math.min(1, whisk / METERS.whisk.center);
  const teaColor = mix(mix(LIQUID.water, powder, 0.3 * strength), hojicha ? LIQUID.hojicha : LIQUID.matcha, stirred * (0.45 + 0.5 * strength));
  if (tea) (tea as Layer).color.copy(teaColor);
  const milky = Math.min(1, milkAfterTea / METERS.pour.center);
  let top = layers.at(-1)?.color.clone() ?? new THREE.Color(teaColor);
  if (milky > 0) {
    top = mix(teaColor, LIQUID.milk, 0.2 + 0.32 * milky);
    if (vessel !== 'glass') for (const l of layers) l.color.copy(top);
  }
  const dissolved = Math.min(1, water / 0.35);
  const over = Math.max(0, level - 0.95) + (drink.results.some((r) => r.flaw === 'over-whisked' || r.flaw === 'too-much-pour') ? 0.12 : 0)
    + (drink.meter?.kind === 'whisk' ? Math.max(0, drink.meter.value - drink.meter.bandHigh) : 0);
  const foam = stirred * (1 - milky * 0.72);
  if (sift > 0 && dissolved < 1) level = Math.max(level, underTea);
  return {
    level: Math.min(0.98, level + foam * 0.06), layers, top, swirl: milky, foam,
    clump: tea ? Math.max(0, strength * (1 - stirred * 1.4)) * 0.9 : 0,
    powderColor: powder, foamColor: hojicha ? LIQUID.foamHojicha : LIQUID.foamMatcha,
    mound: strength * (1 - dissolved), ice: drink.added.includes('ice'), sesame: drink.added.includes('sesame'),
    line, spill: Math.min(1, over * 5), hot: water > 0.2 && !drink.added.includes('ice'), tea: tea !== null,
  };
}
