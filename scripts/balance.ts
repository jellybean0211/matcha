/**
 * Plays whole runs with the real barista and the real business rules. Only the spending differs.
 * Fails when an investor's 100th cafe falls outside weeks 50 to 75, when buying nothing but cafes is not at least 10 weeks
 * slower, or when a boss who never spends goes broke in the first year.
 * Options: --seeds 5  --only Investor  --verbose
 */
import type { GameState } from '../src/contract';
import { COURSES, DRINK_IDS, EMPIRE, RECIPES, UPGRADES, UPGRADE_IDS } from '../src/data';
import { branchCost, canBuyCourse, canBuyPerk, canBuyRecipe, canBuySite, districtMultiplier, perkCost } from '../src/selectors';
import { FURNITURE } from '../src/floor';
import { businessSim } from '../src/sim/business';
import { shiftSim } from '../src/sim/shift';
import { createGameState } from '../src/state';
import { TICK } from '../src/data';

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? null : process.argv[i + 1]; };
const verbose = process.argv.includes('--verbose'), seeds = Number(arg('seeds') ?? 5), only = arg('only');
const TARGET = { low: 50, high: 75, edge: 10 }, MAX_WEEKS = 120, IDLE_WEEKS = 52;
type Style = 'Investor' | 'Expander' | 'Idle';

interface Run { at: Record<number, number | null>; end: string; week: number; cash: number; quality: number }
function play(style: Style, seed: number): Run {
  const state: GameState = createGameState(seed, businessSim.createInitialState(seed));
  const b = state.business, at: Run['at'] = { 2: null, 10: null, 50: null, 100: null };
  const act = (action: Parameters<typeof businessSim.act>[1]) => businessSim.act(state, action, () => {}).ok;
  const last = style === 'Idle' ? IDLE_WEEKS : MAX_WEEKS;
  while (b.week <= last && state.phase === 'office') {
    // Keeps a bad week and the next standing orders in hand before it spends.
    const spare = () => b.cash - 3400 - b.branches.reduce((s, x) => s + 1000 * districtMultiplier(x.district), 0);
    if (style === 'Investor') {
      for (const item of [...b.inbox]) {
        const paid = item.choices.find((c) => c.cost > 0 && c.cost < spare() && c.cost < item.stake);
        act({ type: 'office/resolveInbox', itemId: item.id, choiceId: (paid ?? item.choices.find((c) => c.id === item.defaultChoiceId)!).id });
      }
      if (b.branches.length === 1 && b.week <= 2) while (b.layout.items.filter((i) => i.kind === 'table-two').length < 5 && spare() > FURNITURE['table-two'].cost && [6, 7, 8, 9, 5].some((row) => [0, 2, 4, 6, 8, 10].some((col) => act({ type: 'office/placeItem', kind: 'table-two', col, row, rot: 0 })))) ;
      while (canBuyCourse(b).ok && COURSES[b.courses].cost < spare() && b.branches.length > b.courses * 3) act({ type: 'office/buyCourse' });
      if (b.branches.length >= 3) for (const d of DRINK_IDS) if (canBuyRecipe(b, d).ok && RECIPES[d].unlockCost < spare()) act({ type: 'office/buyRecipe', drink: d });
      if (b.branches.length >= 12) for (const u of UPGRADE_IDS) if (UPGRADES[u].cost < spare()) act({ type: 'office/buyUpgrade', upgrade: u });
      for (const d of b.districts) if (canBuyPerk(b, d.id).ok && perkCost(b, d.id) < spare()) act({ type: 'office/buyPerk', district: d.id });
      if (b.branches.length >= 5) for (const d of b.districts) if (!d.manager && b.branches.filter((x) => x.district === d.id).length >= 5) act({ type: 'office/hireManager', district: d.id });
    }
    if (style !== 'Idle') {
      for (let district = 1; district <= EMPIRE.districts; district++) {
        for (let site = 0; site < EMPIRE.sitesPerDistrict; site++) {
          if (state.phase === 'office' && canBuySite(b, district, site).ok && branchCost(district) < spare()) act({ type: 'office/buyBranch', district, site });
        }
      }
    }
    for (const n of [2, 10, 50, 100]) if (at[n] === null && b.branches.length >= n) at[n] = b.week;
    if (b.branches.length >= EMPIRE.goal) break;
    const cash = b.cash, shift = shiftSim.create(businessSim.prepareShift(state, () => {}));
    businessSim.openTill(b, shift.setup.branchId, cash - b.cash);
    for (let guard = 0; shift.status !== 'done'; guard++) {
      if (guard > 600 / TICK) throw new Error(`The barista is stuck in week ${b.week}, seed ${seed}`);
      shiftSim.tick(shift, TICK, () => {});
      businessSim.runTill(b, shift, () => {});
    }
    state.phase = 'shift';
    businessSim.finishShift(state, shift.result!, () => {});
    const r = b.reports.at(-1)!;
    if (verbose) console.log(`  w${r.week} cafes ${b.branches.length} courses ${b.courses} cash ${Math.round(b.cash)} profit ${Math.round(r.profit)} rating ${b.rating.toFixed(2)} standard ${b.houseStandard.toFixed(2)} opening ${r.grandOpening ?? '-'}`);
    if ((state.phase as GameState['phase']) === 'report') act({ type: 'office/closeReport' });
  }
  return { at, end: state.phase, week: b.week, cash: b.cash, quality: b.houseStandard };
}
const middle = (values: (number | null)[]) => { const s = values.map((v) => v ?? Infinity).sort((a, z) => a - z); return s[Math.floor(s.length / 2)]; };
const show = (v: number) => (Number.isFinite(v) ? `week ${v}` : 'never');
const hundred: Partial<Record<Style, number>> = {};
let broke = 0;
for (const style of ['Investor', 'Expander', 'Idle'] as Style[]) {
  if (only && only !== style) continue;
  const runs = Array.from({ length: seeds }, (_, i) => play(style, i + 1));
  hundred[style] = middle(runs.map((r) => r.at[100]));
  if (style === 'Idle') broke = runs.filter((r) => r.end === 'gameover').length;
  console.log(`${style.padEnd(9)} ${[2, 10, 50, 100].map((n) => `${n}: ${show(middle(runs.map((r) => r.at[n])))}`).join('  ')}  ends ${runs.map((r) => `${r.end}@${r.week} RM${Math.round(r.cash / 1000)}k ${r.quality.toFixed(2)}`).join(', ')}`);
}
if (!only) {
  const good = hundred.Investor!, checks: [boolean, string][] = [
    [good >= TARGET.low && good <= TARGET.high, `an investor's 100th cafe is ${show(good)}, target weeks ${TARGET.low} to ${TARGET.high}`],
    [hundred.Expander! >= good + TARGET.edge, `buying only cafes gets there ${show(hundred.Expander!)}, target at least ${TARGET.edge} weeks later`],
    [broke === 0, `a boss who never spends goes broke in ${broke} of ${seeds} runs, target 0`],
  ];
  for (const [ok, text] of checks) console.log(`${ok ? 'PASS' : 'FAIL'}: ${text}`);
  process.exitCode = checks.every(([ok]) => ok) ? 0 : 1;
}
