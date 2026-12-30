/** The boss's screens: title, spending panels beside the live cafe, weekly report, ending and game over. */
import type { Action, DecorGhost, DrinkId, FurnitureKind, GameEvent, GameState, GridCell, PickId, StaffRole, SystemId, UiContext, UiModule, UpgradeId } from '../../contract';
import { AUTO, BARISTA, COURSES, DISTRICTS, EMPIRE, ORDERS_PER_CUSTOMER, PERK, QUIT_MORALE, RECIPES, ROLE_NAMES, ROLES, STAFF_LEVELS, TOOL_LIFT } from '../../data';
import { FURNITURE, GRID, sameCell, seatsOf, STAFF_SPOTS } from '../../floor';
import { branchCost, branchesIn, branchId, findBranch, hasSystem, homeBranch, loanPayment } from '../../selectors';
import { cellUnder, freeSpot, itemAt, itemOf, nextRot, pickUp, previewOf, problemAt, sameGhost, spotAt, targetOf, turnInPlace } from './decor';
import { h, type Html, patch } from './html';
import { bestSite, drinkQuality, money } from './model';
import { face } from './parts';
import './office.css';
import './hud.css';
import './menus.css';
import { billArt, districtArt, glyph, optionArt } from './art';
import { developPhotos } from '../../render/photos';
import { nextStep } from './steps';
import { createToasts, toastFor } from './toasts';
import { type Bought, type Command, createUiState, type Pick, type Tab, type UiState } from './uiState';
import { officeView } from './views/office';
import { policyNews } from './views/policyControls';
import { requestCard } from './views/requests';
import { chanceCard } from './views/chances';
import { chanceEffects } from '../../sim/business/chances';
import { runCard } from './views/runCard';
import { reportView } from './views/report';
import { endingView, gameOverView, titleView } from './views/screens';

/** Money leaves with these, so the second half of a double click must not repeat them. */
const SPENDS = /^(ui\/(build|buyPiece|batch|sell)|office\/(buy|upgrade|place|set(Floor|Wall)|sell|take|hire|fire|promote|raise|help|sign|choose|resolve|startShift|closeReport)|shell\/newGame)/;
/** Only these may repeat as fast as somebody can click. */
const REPEATS = /^(shell\/setSpeed|ui\/(roll|buyCount|site|trend))/;
/** After the goal changes, its button waits this long, or a second tap buys something nobody read. */
const SETTLE_MS = 1100, CALM_MS = 650, CALM_REACH = 24;
/** Space kept around what was clicked, and between the room and the things on top of it. */
const CLEAR = { x: 70, y: 84 } as const;
/** Shown one after the other, each in the week from which it leads somewhere. */
const HINTS = [{ id: 'floor', week: 1, at: 'cell:6:6', text: 'Tap the floor to add tables' }, { id: 'barista', week: 1, at: 'player', text: 'Tap me to learn better drinks' }, { id: 'team', week: 3, at: 'staff:floor', text: 'Tap your team to promote or raise' }] as const satisfies { id: string; week: number; at: PickId; text: string }[];
const SICK_NEWS: Record<StaffRole, string> = { till: 'Queues are longer this week', floor: 'Tables clear slowly this week', wash: 'Clean bowls run short this week' };
const NEWS_TABS: Partial<Record<SystemId, Tab>> = { hiring: 'staff', 'review-replies': 'reviews', suppliers: 'supply', contracts: 'supply' };
/** Every accepted action saves the game, so long lists are spread over frames. */
const ACTIONS_PER_FRAME = 5;
/** How long a new cafe holds the map on screen, and how long reading keeps the countdown away. */
/** After the first few, only a new district and a milestone interrupt the week. */
const TRIPS_UNTIL = 4, TRIP_SECONDS = 3.4, READING_SECONDS = 3;
const HELLOS = ['Hi, boss!', 'Smells like Monday, only good.', 'My foam has a face!', 'Best seat in town.', 'I told my sister about you.', 'Is this chair taken? By me. Yes.', 'Green is my colour.', 'You remembered me!', 'One sip and I like people again.', 'Do you ever sleep?', 'I came for the wifi. I stayed for this.'];
/** Below this width a cafe name beside the cash would cover the rating. */
const WIDE = 1700;
const DRAG_PIXELS = 6, CARD_SECONDS = 0.2;
/** Events of the busy cafe floor. They change nothing on these screens. */
const BOSS_EVENTS = /^(purchase|itemOut|costs|chance|jar|furniture|greeted|shiftStarted|branch|district|milestone|staff|stock|system|phase|state|week|news|camera|grand|action|tip|guestRated|drinkServed)/;
/** The one number to remember a purchase by. */
function gainOf(what: Bought['what'], id: string, b: GameState['business']): string {
  switch (what) {
    case 'course': return `+${Math.round(BARISTA.lift * 100)}% quality`;
    case 'upgrade': { const lift = TOOL_LIFT[id as UpgradeId]; return lift ? `+${Math.round(lift * 100)}% quality` : id === 'neon' ? '+100 guests' : id === 'terrace' ? 'patient guests' : 'faster'; }
    case 'furniture': { const kind = b.layout.items.find((i) => i.id === id)?.kind; return kind ? (FURNITURE[kind].seats.length ? `+${FURNITURE[kind].seats.length} seats` : `+${FURNITURE[kind].ambience} ambience`) : ''; }
    case 'recipe': return `${money(RECIPES[id as DrinkId].price)} a cup`;
    case 'perk': return `+${Math.round(PERK.guests * 100)}% guests`;
    default: return 'nicer room';
  }
}
const keptShare = ({ till }: GameState['business']): number => (till && till.covered < till.due ? till.share : 1);
export function createOfficeUi(): UiModule {
  const root = document.createElement('div');
  root.className = 'o-root';
  const screen = document.createElement('div'), card = document.createElement('div'), tip = document.createElement('div');
  tip.className = 'o-tip panel';
  tip.hidden = true;
  const toasts = createToasts();
  const bubbles = Object.fromEntries(ROLES.map((role) => {
    const el = Object.assign(document.createElement('button'), { type: 'button', className: 'o-bubble', hidden: true });
    el.dataset.testid = `bubble-${role}`;
    el.dataset.cmd = JSON.stringify({ type: 'ui/pick', pick: { kind: 'staff', role } } satisfies Command);
    return [role, el];
  })) as Record<StaffRole, HTMLButtonElement>;
  const pointerHand = document.createElement('div');
  pointerHand.className = 'o-hint';
  pointerHand.dataset.testid = 'hint';
  pointerHand.hidden = true;
  root.append(...Object.values(bubbles), pointerHand, screen, card, tip, toasts.el);
  /** The goal on the card, and until when its button waits. */
  let goal = '', settled = 0, mapped = false;
  /** Help for many cafes is one message, not one each. */
  let hushed = false;
  let ctx: UiContext;
  let state: Readonly<GameState>;
  let ui: UiState = createUiState();
  /** Part of a menu to bring into view after the next redraw. */
  let jump: string | null = null;
  let cardIn = 0, dirty = true, shown: string | null = null, hovered: PickId | null = null;
  /** Last pointer position over the 3D view, null over a panel. */
  let pointer: { x: number; y: number } | null = null, moved = false;
  const queue: Action[] = [];
  /** The panel that opens next holds something new: show where. */
  let point = false;
  function pointOut(): void {
    point = false;
    const target = root.querySelector<HTMLElement>('.o-mate:has([data-testid="raise-staff"])') ?? root.querySelector<HTMLElement>('.o-body .o-fields, .o-body [data-testid^="tile-supplier"]')?.closest<HTMLElement>('.o-sec');
    if (target && !target.closest('.m-staff')) target.scrollIntoView({ block: target.offsetHeight > 360 ? 'start' : 'end' });
    target?.animate([{ background: 'transparent', boxShadow: '0 0 0 12px transparent', borderRadius: '6px' }, { background: 'rgb(156 203 95 / .16)', boxShadow: '0 0 0 12px rgb(156 203 95 / .16)', borderRadius: '6px' }, { background: 'transparent', boxShadow: '0 0 0 12px transparent', borderRadius: '6px' }], { duration: 900, iterations: 2 });
  }

  const send = (action: Action) => { dirty = true; return ctx.dispatch(action); };
  function openTab(tab: Tab, branch?: string): void {
    ui.tab = tab;
    point = ui.fresh.includes(tab) || (tab === 'staff' && state.business.branches.some((x) => x.staff.some((p) => p.morale < QUIT_MORALE)));
    ui.fresh = ui.fresh.filter((t) => t !== tab);
    ui.closed = false;
    ui.tool = ui.pick = ui.peek = null;
    ui.refusal = null;
    showTip(null);
    // The cafe on screen, unless somebody asked for another one.
    ui.branchId = branch ?? null;
    // The mark on the tab leads to the person it is about.
    const leaver = tab === 'staff' && !ui.branchId ? state.business.branches.find((x) => x.staff.some((p) => p.morale < QUIT_MORALE)) : undefined;
    if (leaver) ui.branchId = leaver.id;
    if (tab === 'city') ui.site ??= bestSite(state.business);
  }
  function run(command: Command): void {
    ui.trip = 0;
    ui.wide = false;
    apply(command);
    cardIn = 0;
    // Whoever is still deciding gets the full pause again.
    if (state.phase === 'office' && !state.auto.held && command.type !== 'shell/setAuto') send({ type: 'shell/setAuto', held: false });
    syncWorld();
  }
  function apply(command: Command): void {
    dirty = true;
    if (command.type !== 'ui/confirm') ui.confirm = null;
    switch (command.type) {
      case 'ui/tab': return openTab(command.tab, command.branchId);
      case 'ui/close': ui.closed = true; ui.tool = ui.pick = null; return;
      case 'ui/branch': ui.branchId = command.branchId; return;
      case 'ui/site': ui.site = { district: command.district, site: command.site }; ui.buyCount = 1; if (ui.tab !== 'city') openTab('city'); return;
      case 'ui/buyCount': ui.buyCount = command.count; return;
      case 'ui/confirm': ui.confirm = command.key; return;
      case 'ui/toggle': ui.open[command.key] = command.open; return;
      case 'ui/reportDetails': ui.open.report = !ui.open.report; if (ui.open.report) send({ type: 'shell/setAuto', held: true }); return;
      case 'ui/trend': ui.trend = command.trend; return;
      case 'ui/reportBranch': ui.reportBranch = command.branchId; return;
      case 'ui/loan': ui.loan = command.amount; return;
      case 'ui/batch': {
        queue.push(...command.actions);
        ui.buyCount = 1;
        // Nine cafes at once deserve the whole map, not the panel.
        const many = command.actions.length, first = command.actions[0], owned = first?.type === 'office/buyBranch' ? branchesIn(state.business, first.district).length + many : 0;
        hushed = first?.type !== 'office/buyBranch';
        drain();
        if (first?.type !== 'office/buyBranch') { toasts.show({ title: `Help for ${many} cafes`, text: 'Staffed, cleaned and happier', art: optionArt('roster', 'full') }); return; }
        ui.trip = TRIP_SECONDS + many * 0.13;
        ui.wide = true;
        toasts.show({ big: true, title: `${many} new cafes!`, text: owned >= EMPIRE.sitesPerDistrict ? `${DISTRICTS[first.district - 1].name} belongs to you` : `${owned} of ${EMPIRE.sitesPerDistrict} in ${DISTRICTS[first.district - 1].name}`, art: districtArt(first.district, 7, many) });
        return;
      }
      case 'ui/pick': return select(command.pick);
      case 'ui/roll': {
        const shelf = screen.querySelector('.o-shelf');
        shelf?.scrollBy({ left: command.by * shelf.clientWidth * 0.8, behavior: ctx.testMode ? 'auto' : 'smooth' });
        return;
      }
      case 'ui/build': {
        const spot = ui.pick?.kind === 'cell' ? spotAt(state.business, command.kind, ui.pick) : null;
        if (spot && send({ type: 'office/placeItem', kind: command.kind, ...spot }).ok) ui.pick = ui.peek = null;
        return;
      }
      case 'ui/buyPiece': {
        const spot = freeSpot(state.business, command.kind);
        ui.tool = null;
        ui.refusal = spot ? null : 'There is no room left for this. Sell or move something first.';
        if (spot) send({ type: 'office/placeItem', kind: command.kind, ...spot });
        return;
      }
      case 'ui/putDown': keepTurn(); return select(null);
      case 'ui/turn': return turn();
      case 'ui/sell': {
        const id = ui.tool?.itemId;
        if (id && send({ type: 'office/sellItem', itemId: id }).ok) ui.tool = null;
        return;
      }
      default: {
        const from = findBranch(state.business, state.business.homeBranchId)?.name ?? '';
        if (!send(command).ok) return;
        if (command.type === 'office/returnItem') { toasts.drop('[data-testid="undo"]'); toasts.show({ title: 'Taken back', text: 'You got the full price' }); }
        if (command.type === 'office/setPolicy') toasts.show({ title: policyNews(command.patch) || 'Agreed!', text: 'It counts when this week closes' });
        if (command.type === 'office/takeLoan') toasts.show({ title: `Loan +${money(command.amount)}`, text: `${money(loanPayment(command.amount))} a week from now on`, art: billArt });
        if (command.type === 'office/chooseBranch' && state.phase === 'office') {
          const to = findBranch(state.business, command.branchId)!;
          ui.closed = true;
          toasts.show({ title: to.name, text: `Your head barista left ${from} for this one`, art: districtArt(to.district, 3, 3) });
        }
        if (command.type !== 'office/promote') return;
        const s = findBranch(state.business, command.branchId)?.staff.find((x) => x.id === command.staffId);
        if (s) toasts.show({ big: true, title: 'Level up!', text: `${s.name}: ${STAFF_LEVELS[(s.level ?? 1) - 1]}`, art: face(s.look) });
      }
    }
  }
  /** One thing at a time: a choice in the room folds the panel away. */
  function select(pick: Pick | null): void {
    ui.pick = pick;
    if (pick) ui.seen[pick.kind === 'cell' ? 'floor' : pick.kind === 'staff' ? 'team' : 'barista'] = true;
    ui.tool = ui.peek = null;
    ui.refusal = null;
    if (pick) ui.closed = true;
  }
  /** Turning a piece and walking away keeps the turn when it fits where the piece stands. */
  function keepTurn(): void {
    const { tool } = ui, item = tool && itemOf(state.business, tool.itemId);
    if (item && tool.rot !== item.rot && !problemAt(state.business, tool, item)) send({ type: 'office/moveItem', itemId: item.id, col: item.col, row: item.row, rot: tool.rot });
  }
  /** Stops at the first refusal: the rest of a list would fail for the same reason. */
  function drain(): void {
    for (let i = 0; i < ACTIONS_PER_FRAME && queue.length; i++) if (!send(queue.shift()!).ok) queue.length = 0;
  }

  const element = (e: Event) => (e.target instanceof Element ? e.target : null);
  root.addEventListener('click', (e) => {
    const target = element(e)?.closest<HTMLElement>('[data-cmd]');
    quiet = element(e)?.closest<HTMLElement>('[data-tip]') ?? null;
    resting = true;
    showTip(null);
    const roll = element(e)?.closest<HTMLElement>('[data-roll]');
    if (roll) return run({ type: 'ui/roll', by: Number(roll.dataset.roll) });
    if (!target || target.hasAttribute('disabled')) return;
    const command = JSON.parse(target.dataset.cmd!) as Command;
    if (e.detail > 1 && !REPEATS.test(command.type)) return;
    clicked = { x: e.clientX, y: e.clientY, at: performance.now(), command: target.dataset.cmd! };
    run(command);
  });
  /** The last click on a button, and the button that waits because it appeared under it. */
  let clicked = { x: 0, y: 0, at: -Infinity, command: '' }, calmed: HTMLButtonElement | null = null;
  /** Whatever slides under a resting pointer and costs money is asleep for a moment, so a fast second click never answers something unseen. */
  function calm(): void {
    const fresh = performance.now() - clicked.at < CALM_MS;
    if (!fresh) { if (calmed) { calmed.classList.remove('settling'); calmed = null; dirty = true; cardIn = 0; } return; }
    const el = document.elementFromPoint(clicked.x, clicked.y)?.closest<HTMLButtonElement>('button[data-cmd]');
    if (!el || !root.contains(el) || el.dataset.cmd === clicked.command || (el.disabled && el !== calmed) || (!clicked.command.includes('closeReport') && !SPENDS.test((JSON.parse(el.dataset.cmd!) as Command).type))) return;
    calmed = el;
    el.disabled = true;
    el.classList.add('settling');
  }
  root.addEventListener('wheel', (e) => {
    const shelf = element(e)?.closest<HTMLElement>('.o-shelf, .o-strip, .o-resumes');
    if (shelf && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { shelf.scrollLeft += e.deltaY; e.preventDefault(); }
  }, { passive: false });
  root.addEventListener('change', (e) => {
    const select = element(e)?.closest<HTMLSelectElement>('select[data-change]');
    if (select) run({ type: 'ui/branch', branchId: select.value });
  });
  /** What the pointer rests on, and what was just clicked: a click is an answer, so its hint stays away. */
  let hinted: HTMLElement | null = null, quiet: HTMLElement | null = null;
  /** Nothing explains itself under a pointer that has not moved since the click. */
  let resting = false;
  function showTip(text: string | null, x = 0, y = 0, beside = false, below = false, right = false): void {
    tip.hidden = !text;
    if (!text) return;
    if (tip.textContent !== text) tip.textContent = text;
    if (right) { tip.style.transform = `translate(${Math.min(x + 10, innerWidth - tip.offsetWidth - 8)}px, ${Math.max(tip.offsetHeight / 2 + 8, y)}px) translate(0, -50%)`; return; }
    if (beside) { tip.style.transform = `translate(${x}px, ${y}px) translate(calc(-100% - 10px), -50%)`; return; }
    const half = tip.offsetWidth / 2 + 8;
    if (below) { tip.style.transform = `translate(${Math.min(innerWidth - half, Math.max(half, x))}px, ${y + 14}px) translate(-50%, 0)`; return; }
    tip.style.transform = `translate(${Math.min(innerWidth - half, Math.max(half, x))}px, ${Math.max(tip.offsetHeight + 10, y)}px) translate(-50%, calc(-100% - 8px))`;
  }
  root.addEventListener('pointerover', (e) => {
    const peek = (element(e)?.closest<HTMLElement>('[data-peek]')?.dataset.peek ?? null) as FurnitureKind | null;
    if (peek !== ui.peek) { ui.peek = peek; dirty = true; }
    const target = element(e)?.closest<HTMLElement>('[data-tip]');
    if (target !== quiet) quiet = null;
    hinted = target ?? null;
    hint();
  });
  function hint(): void {
    if (!hinted?.isConnected || hinted === quiet || resting) return showTip(null);
    const box = hinted.getBoundingClientRect(), text = hinted.getAttribute('data-tip'), corner = hinted.closest('.o-corner > *');
    if (hinted.closest('.o-top')) { showTip(text, box.left + box.width / 2, box.bottom, false, true); return; }
    if (corner) showTip(text, corner.getBoundingClientRect().left, box.top + box.height / 2, true);
    else showTip(text, box.left + box.width / 2, box.top);
  }
  root.addEventListener('pointerleave', () => { hinted = null; showTip(null); });

  /** Something earned travels from the guest to the place that counts it. */
  function fly(kind: string, text: string, from: PickId, to: string, side = 0): void {
    const start = ctx.project(from), box = root.querySelector(to)?.getBoundingClientRect();
    if (state.phase !== 'shift' || !start?.visible || !box || !ui.closed) return;
    start.x += side;
    const node = Object.assign(document.createElement('span'), { className: `o-fly ${kind}`, textContent: text });
    node.setAttribute('aria-hidden', 'true');
    root.append(node);
    const x = box.left + 8, y = box.top + box.height / 2;
    node.animate([{ transform: `translate(${start.x}px, ${start.y - 60}px) scale(.6)`, opacity: 0 }, { transform: `translate(${start.x}px, ${start.y - 90}px) scale(1.25)`, opacity: 1, offset: 0.25 }, { transform: `translate(${start.x}px, ${start.y - 90}px) scale(1.1)`, opacity: 1, offset: 0.45 }, { transform: `translate(${x}px, ${y}px) scale(.35)`, opacity: 0 }], { duration: 1700, easing: 'ease-in-out' }).finished.finally(() => node.remove());
  }
  const HELLO_REACH = 62;
  /** The guest under the pointer. Heads are far above the picked floor, so distance on screen decides. */
  function guestAt(at: { x: number; y: number }): number | null {
    let best: number | null = null, near = HELLO_REACH;
    for (const c of state.shift?.customers ?? []) {
      const p = c.stage === 'gone' || c.stage === 'queueing' ? null : ctx.project(`customer:${c.id}`), away = p?.visible ? Math.hypot(p.x - at.x, p.y + 34 - at.y) : Infinity;
      if (away < near) { near = away; best = c.id; }
    }
    return best;
  }
  function greet(): void {
    const id = pointer && guestAt(pointer);
    if (id !== null && !state.business.till?.greeted.includes(id)) send({ type: 'office/greet', customerId: id });
  }
  function hello(id: number, star = true): void {
    const p = ctx.project(`customer:${id}`), guest = state.shift?.customers.find((c) => c.id === id);
    if (!p?.visible || !guest) return;
    const node = Object.assign(document.createElement('span'), { className: 'o-fly o-hello', textContent: `${guest.name.split(' ')[0]}: ${HELLOS[(id + (star ? 0 : 1 + Math.floor(Math.random() * 6))) % HELLOS.length]}` });
    root.append(node);
    node.animate([{ transform: `translate(${p.x}px, ${p.y - 40}px) translate(-50%, 0) scale(.6)`, opacity: 0 }, { transform: `translate(${p.x}px, ${p.y - 62}px) translate(-50%, 0)`, opacity: 1, offset: 0.12 }, { transform: `translate(${p.x}px, ${p.y - 66}px) translate(-50%, 0)`, opacity: 1, offset: 0.85 }, { transform: `translate(${p.x}px, ${p.y - 80}px) translate(-50%, 0)`, opacity: 0 }], { duration: 2200 }).finished.finally(() => node.remove());
    if (star) fly('o-star', '★', `customer:${id}`, '[data-testid="tip-jar"]');
  }
  /** Takings of the other cafes drop in under the cash. */
  function bonus(text: string): void {
    const box = root.querySelector('[data-testid="cash"]')?.getBoundingClientRect();
    if (!box || !ui.closed) return;
    const node = Object.assign(document.createElement('span'), { className: 'o-fly o-bonus num', textContent: text });
    root.append(node);
    node.animate([{ transform: `translate(${box.left}px, ${box.bottom + 36}px)`, opacity: 0 }, { transform: `translate(${box.left}px, ${box.bottom + 14}px)`, opacity: 1, offset: 0.15 }, { transform: `translate(${box.left}px, ${box.bottom + 14}px)`, opacity: 1, offset: 0.75 }, { transform: `translate(${box.left}px, ${box.bottom - 6}px) scale(.6)`, opacity: 0 }], { duration: 1900, easing: 'ease-out' }).finished.finally(() => node.remove());
  }
  /** The jar empties into the purse, coin by coin. */
  function pour(cash: number): void {
    const from = root.querySelector('[data-testid="tip-jar"]')?.getBoundingClientRect(), to = root.querySelector('[data-testid="cash"]')?.getBoundingClientRect();
    if (!from || !to || !ui.closed) return;
    for (let i = 0; i < 14; i++) {
      const node = Object.assign(document.createElement('span'), { className: 'o-fly o-gold-coin' }), x = from.left + 20, y = from.top + 10, side = (Math.random() - 0.5) * 160, up = -60 - Math.random() * 110;
      root.append(node);
      node.animate([{ transform: `translate(${x}px, ${y}px) scale(.5)`, opacity: 1 }, { transform: `translate(${x + side}px, ${y + up}px) scale(1.15)`, opacity: 1, offset: 0.35, easing: 'ease-in' }, { transform: `translate(${to.left + 20}px, ${to.top}px) scale(.6)`, opacity: 1 }], { duration: 850 + i * 55, delay: i * 35, easing: 'ease-out', fill: 'backwards' }).finished.finally(() => node.remove());
    }
    gain(`+${money(cash)}`, '[data-testid="cash"]');
  }
  /** A gain pops up under the number it changed. */
  function gain(text: string, to: string): void {
    const box = root.querySelector(to)?.getBoundingClientRect();
    if (!box || !ui.closed) return;
    const node = Object.assign(document.createElement('span'), { className: 'o-fly o-bonus num', textContent: text });
    root.append(node);
    node.animate([{ transform: `translate(${box.left}px, ${box.bottom + 40}px) scale(.6)`, opacity: 0 }, { transform: `translate(${box.left}px, ${box.bottom + 14}px) scale(1.3)`, opacity: 1, offset: 0.2 }, { transform: `translate(${box.left}px, ${box.bottom + 14}px)`, opacity: 1, offset: 0.75 }, { transform: `translate(${box.left}px, ${box.bottom - 6}px) scale(.7)`, opacity: 0 }], { duration: 1900, easing: 'ease-out' }).finished.finally(() => node.remove());
  }
  /** Cash counts up or down to its new value. */
  let cashShown: number | null = null;
  function countCash(dt: number): void {
    const node = root.querySelector<HTMLElement>('[data-testid="cash"]'), target = state.business.cash;
    if (!node) { cashShown = null; return; }
    const gap = cashShown === null ? 0 : target - cashShown;
    cashShown = Math.abs(gap) < 3 ? target : cashShown! + gap * Math.min(1, dt * 7);
    const text = money(cashShown);
    if (node.textContent !== text) node.textContent = text;
    node.classList.toggle('up', gap > 3);
    node.classList.toggle('down', gap < -3);
    node.classList.toggle('o-bad', target < 0);
  }

  /** The room can be clicked whenever it shows, before opening and during the day. */
  const inOffice = () => state?.phase === 'office' || state?.phase === 'shift';
  /** A menu or a choice in the room is open, so a visitor waits as a button on the card. */
  const busy = () => !ui.closed || !!ui.pick || !!ui.tool;
  const inRoom = () => inOffice() && !onMap();
  function turn(): void {
    const { tool } = ui;
    if (!tool) return;
    dirty = true;
    ui.refusal = null;
    const item = itemOf(state.business, tool.itemId);
    // From the panel there is no spot to preview, so a standing piece turns at once.
    if (item && !pointer) {
      const rot = turnInPlace(state.business, item);
      if (rot !== null && send({ type: 'office/moveItem', itemId: item.id, col: item.col, row: item.row, rot }).ok) tool.rot = rot;
    } else tool.rot = nextRot(tool.rot);
  }
  function aim(cell: GridCell | null): void {
    const { tool } = ui;
    if (tool?.grabbed && pointer && Math.hypot(pointer.x - tool.grabbed.x, pointer.y - tool.grabbed.y) < DRAG_PIXELS) return;
    if (tool && pointer) tool.grabbed = null;
    if (!tool || tool.cell === cell || (tool.cell && cell && sameCell(tool.cell, cell))) return;
    tool.cell = cell;
    ui.refusal = null;
    dirty = true;
  }
  const cellOf = (id: PickId | null): GridCell | null => {
    const match = id && /^cell:(\d+):(\d+)$/.exec(id);
    return match ? { col: Number(match[1]), row: Number(match[2]) } : pointer && cellUnder(pointer.x, pointer.y, ctx.project);
  };
  function press(id: PickId | null): void {
    // A click beside an open menu only closes it.
    if (pointer && performance.now() - clicked.at < CALM_MS && Math.hypot(pointer.x - clicked.x, pointer.y - clicked.y) < CALM_REACH) return;
    if (!ui.closed) return run({ type: 'ui/close' });
    use(id);
    if (ui.tool || ui.pick) ui.closed = true;
    if (state.phase === 'office' && !state.auto.held) send({ type: 'shell/setAuto', held: false });
    syncWorld();
  }
  function use(id: PickId | null): void {
    const b = state.business, cell = cellOf(id), { tool } = ui;
    if (!tool || id?.startsWith('staff:')) {
      const role = id?.startsWith('staff:') ? (id.slice(6) as StaffRole) : ROLES.find((r) => id === `cell:${STAFF_SPOTS[r].col}:${STAFF_SPOTS[r].row}` && !homeBranch(b).staff.some((s) => s.role === r));
      dirty = true;
      if (role) return select({ kind: 'staff', role });
      if (id === 'player') return select({ kind: 'barista' });
      if (id === 'helper') return openTab('staff');
      if (id === 'parcel') { toasts.show({ title: 'Delivery', text: 'The team unpacks it after closing' }); return; }
      if (id === 'board') return openTab('menu');
      if (id === 'fridge') return openTab('supply');
      if (id?.startsWith('customer:')) return select(null);
      if (/^(powder|pour):/.test(id ?? '')) return openTab('supply');
      if (id?.startsWith('item:')) return openTab('menu');
      if (/^(station|tray):|^(kettle|whisk|bin)$/.test(id ?? '')) { openTab('shop'); jump = '[data-part="tools"]'; return; }
    }
    const touched = id?.startsWith('furniture:') ? itemOf(b, id.slice('furniture:'.length)) : !tool && id?.startsWith('cell:') && cell ? itemAt(b, cell) : !tool && id?.startsWith('table:') ? itemOf(b, seatsOf(b.layout)[Number(id.slice(6))]?.itemId) : undefined;
    dirty = true;
    ui.refusal = null;
    if (!tool) {
      const again = ui.pick?.kind === 'cell' && cell && sameCell(ui.pick, cell), floor = cell && cell.row >= GRID.firstFreeRow && cell.row <= GRID.lastFreeRow;
      select(!touched && floor && !again ? { kind: 'cell', ...cell } : null);
      if (!touched && cell && !floor) toasts.show({ text: cell.row > GRID.lastFreeRow ? 'This row stays free, so guests can walk in' : 'This row stays free for your team', bad: true });
      if (touched) ui.tool = pickUp(touched, pointer);
      return;
    }
    if (tool.itemId && touched && touched.id !== tool.itemId) { ui.tool = pickUp(touched, pointer); return; }
    aim(cell);
    const target = cell && targetOf(b, tool), home = itemOf(b, tool.itemId);
    if (!target) { if (home) ui.tool = null; return; }
    if (home && sameCell(home, target) && home.rot === tool.rot) { ui.tool = null; return; }
    const { problem } = previewOf(b, tool), place = { col: target.col, row: target.row, rot: tool.rot };
    if (problem) { ui.refusal = problem; return; }
    const result = send(tool.itemId ? { type: 'office/moveItem', itemId: tool.itemId, ...place } : { type: 'office/placeItem', kind: tool.kind, ...place });
    if (result.ok) ui.tool = null;
    else ui.refusal = result.reason;
  }
  function decorTip(): void {
    if (!pointer) return;
    const standing = !ui.tool && hovered?.startsWith('furniture:') ? itemOf(state.business, hovered.slice('furniture:'.length)) : undefined;
    const head = hovered && /^(staff|player)/.test(hovered) ? ctx.project(hovered) : null, person = hovered?.startsWith('staff:') ? homeBranch(state.business).staff.find((s) => s.role === hovered!.slice(6))?.name : hovered === 'player' ? 'Head barista' : null;
    showTip(ui.tool ? ui.refusal ?? previewOf(state.business, ui.tool).problem : standing ? FURNITURE[standing.kind].name : person ?? (hovered === 'board' ? 'Menu' : hovered === 'fridge' ? 'Stock' : hovered === 'helper' ? 'Extra hands' : null), (person && head?.x) || pointer.x, person && head ? head.y - 16 : pointer.y - 8);
  }
  let read = 0;
  /** Hammering on a button that sleeps keeps it asleep: it wakes once the hand has paused. */
  function hammer(e: PointerEvent): void {
    const now = performance.now();
    if (now - clicked.at < CALM_MS && Math.hypot(e.clientX - clicked.x, e.clientY - clicked.y) < CALM_REACH) clicked.at = now;
    if (now < settled && document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-testid="step-buy"]')) settled = now + SETTLE_MS;
  }
  const onMove = (e: PointerEvent) => { if (e.type === 'pointerdown') hammer(e); if (e.type === 'pointermove' && Math.hypot(e.clientX - clicked.x, e.clientY - clicked.y) > 4) resting = false; if (e.type === 'pointerdown' && ui.trip > 0) { ui.trip = 0; dirty = true; } if (e.target instanceof Element && e.target.closest('.o-menu, .o-dock, .o-desk, .o-report')) read = READING_SECONDS; pointer = e.target instanceof HTMLCanvasElement ? { x: e.clientX, y: e.clientY } : null; moved = true; };
  const running = () => state?.phase === 'office' || state?.phase === 'shift' || state?.phase === 'report';
  const onKey = (e: KeyboardEvent) => {
    const hid = e.key === 'Escape' && toasts.dismiss();
    if (e.key === 'Escape' && ui.trip > 0) { ui.trip = 0; ui.wide = false; toasts.clear(); dirty = true; return; }
    if (e.key === 'Escape' && state?.phase === 'report' && ui.open.report) { if (!e.repeat) run({ type: 'ui/reportDetails' }); return; }
    if (e.key === 'Escape' && inRoom() && (ui.tool || ui.pick)) { if (!e.repeat) run({ type: 'ui/putDown' }); return; }
    if (e.key === 'Escape' && inOffice() && !ui.closed && !state.clock.paused) { if (!e.repeat) run({ type: 'ui/close' }); return; }
    if (e.key === 'Escape' && inOffice() && ui.open.card && !state.clock.paused) { if (!e.repeat) run({ type: 'ui/toggle', key: 'card', open: false }); return; }
    if (hid) return;
    if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && running() && !e.repeat) { send({ type: 'shell/setPaused', paused: !state.clock.paused }); return; }
    if (!inRoom() || !ui.tool || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'r' || e.key === 'R') run({ type: 'ui/turn' });
  };

  function siteOf(id: PickId | null): { district: number; site: number } | null {
    const match = id && /^(?:site:(\d+):(\d+)|branch:b-(\d+)-(\d+))$/.exec(id);
    return match ? { district: Number(match[1] ?? match[3]), site: Number(match[2] ?? match[4]) } : null;
  }
  function siteTip(): void {
    const site = siteOf(hovered);
    if (!site || !onMap()) return;
    const point = ctx.project(hovered!), b = state.business, owned = findBranch(b, branchId(site.district, site.site));
    showTip(point?.visible ? `${DISTRICTS[site.district - 1].name} ${site.site + 1}: ${owned ? owned.healthReason : b.districts[site.district - 1].status === 'locked' ? 'locked' : money(branchCost(site.district))}` : null, point?.x, point?.y);
  }
  /** The map shows while the Map panel is open, the cafe otherwise. */
  const onMap = () => ui.trip > 0 ? running() : (state?.phase === 'office' || state?.phase === 'shift') && !ui.closed && ui.tab === 'city';
  function syncWorld(): void {
    const reading = inOffice() && busy() && ui.trip <= 0;
    if (!!state.auto.busy !== reading) ctx.dispatch({ type: 'shell/setBusy', busy: reading });
    if (!running()) return;
    const camera = onMap() ? 'map' : 'counter';
    if (state.view.camera !== camera) ctx.dispatch({ type: 'shell/setCamera', camera });
    const ghost = inRoom() ? ghostNow() : null;
    if (!sameGhost(state.view.ghost, ghost)) ctx.dispatch({ type: 'shell/setGhost', ghost });
    const now = state.view.selectedSite, want = onMap() ? ui.site : null;
    const closeUp = ui.trip > 0 && !ui.wide;
    if (want && (now?.district !== want.district || now.site !== want.site || !!now.closeUp !== closeUp)) ctx.dispatch({ type: 'shell/selectSite', ...want, closeUp });
    else if (!want && now) ctx.dispatch({ type: 'shell/clearSite' });
  }
  /** What the pointer can do something with. */
  const lights = (id: PickId | null): boolean => {
    const cell = /^cell:(\d+):(\d+)$/.exec(id ?? '');
    return cell ? Number(cell[2]) >= GRID.firstFreeRow && Number(cell[2]) <= GRID.lastFreeRow && !itemAt(state.business, { col: Number(cell[1]), row: Number(cell[2]) }) : /^(furniture|staff|player|helper)/.test(id ?? '');
  };
  function ghostNow(): DecorGhost | null {
    const b = state.business, { pick, peek } = ui;
    if (ui.tool || pick?.kind !== 'cell') return previewOf(b, ui.tool).ghost;
    const spot = peek && spotAt(b, peek, pick);
    return spot ? { kind: peek, ...spot, valid: FURNITURE[peek!].cost <= b.cash, itemId: null } : { kind: null, col: pick.col, row: pick.row, rot: 0, valid: true, itemId: null };
  }
  /** Empty roles, people with a question and unhappy people call for the boss from where they stand. */
  function placeBubbles(): void {
    const b = state.business, home = homeBranch(b), show = inRoom() && ui.closed && !ui.pick && !ui.tool && hasSystem(b, 'hiring'), [ask] = state.phase === 'office' ? b.inbox : [];
    for (const role of ROLES) {
      const el = bubbles[role], s = home.staff.find((x) => x.role === role), kind = !show ? '' : !s ? 'hire' : ask?.staffId === s.id ? 'ask' : s.morale < QUIT_MORALE ? 'sad' : '';
      const at = kind ? ctx.project(s ? `staff:${role}` : `cell:${STAFF_SPOTS[role].col}:${STAFF_SPOTS[role].row}`) : null;
      el.hidden = !at?.visible;
      if (!at?.visible) continue;
      if (el.dataset.kind !== kind) {
        el.dataset.kind = kind;
        el.innerHTML = kind === 'hire' ? '+ Hire' : kind === 'ask' ? '!' : glyph('frown').text;
        el.setAttribute('aria-label', kind === 'hire' ? `Hire for ${ROLE_NAMES[role].toLowerCase()}` : kind === 'ask' ? `${s!.name} has a question` : `${s!.name} may quit`);
      }
      el.style.transform = `translate(${at.x}px, ${at.y - 14}px) translate(-50%, -100%)`;
    }
  }
  /** One pointing hand at a time while everything is new. */
  function placeHint(): void {
    const b = state.business, free = inRoom() && !busy() && !(state.phase === 'office' && b.inbox.length), next = free ? HINTS.find((x) => x.week === b.week && !ui.seen[x.id]) : undefined;
    const at = next && ctx.project(next.at);
    pointerHand.hidden = !at?.visible;
    if (!next || !at?.visible) return;
    if (pointerHand.dataset.step !== next.id) { pointerHand.dataset.step = next.id; pointerHand.innerHTML = `<span>${next.text}</span>${glyph('tap').text}`; }
    pointerHand.style.transform = `translate(${at.x}px, ${at.y - (next.id === 'floor' ? 4 : 18)}px) translate(-50%, -100%)`;
  }
  /** Slides the room so that it sits between the buttons and the card, and what was clicked stays above its buttons. */
  function frameRoom(): void {
    if (!inRoom()) { ctx.pan(0, 0); return; }
    const card = root.querySelector('.o-start')?.getBoundingClientRect(), nav = root.querySelector('.o-nav')?.getBoundingClientRect(), dock = root.querySelector('[data-testid="dock"]')?.getBoundingClientRect();
    if (!card || !nav) return;
    const now = ctx.pan(goalPan.x, goalPan.y), want = { x: (innerWidth - card.left + 12 - nav.right) / 2, y: 0 };
    if (!ui.closed && ui.tab === 'look') want.x += 240;
    const id: PickId | null = ui.tool?.itemId ? `furniture:${ui.tool.itemId}` : ui.pick?.kind === 'cell' ? `cell:${ui.pick.col}:${ui.pick.row}` : ui.pick?.kind === 'staff' ? (homeBranch(state.business).staff.some((s) => s.role === (ui.pick as { role: StaffRole }).role) ? `staff:${ui.pick.role}` : `cell:${STAFF_SPOTS[ui.pick.role].col}:${STAFF_SPOTS[ui.pick.role].row}`) : ui.pick ? 'player' : null;
    const at = id && dock ? ctx.project(id) : null;
    if (at && dock) {
      // A name point floats over the head, so people need more room below it than a tile.
      const below = id!.startsWith('cell:') ? CLEAR.y : CLEAR.y + 70, x = at.x + now.x, y = at.y + now.y;
      want.y = Math.max(0, y + below - dock.top);
      want.x = Math.min(x - nav.right - CLEAR.x, Math.max(want.x, x + CLEAR.x - card.left));
    }
    if (Math.abs(want.x - goalPan.x) > 1 || Math.abs(want.y - goalPan.y) > 1) { Object.assign(goalPan, want); ctx.pan(want.x, want.y); }
  }
  const goalPan = { x: 0, y: 0 };
  /** Signposts hang over their districts and never leave the screen. */
  function placeSigns(): void {
    screen.querySelectorAll<HTMLElement>('[data-district]').forEach((el) => {
      const at = ctx.project(`district:${Number(el.dataset.district)}`), half = el.offsetWidth / 2;
      if (at) el.style.transform = `translate(${Math.round(Math.max(96 + half, Math.min(innerWidth - 348 - half, at.x)))}px, ${Math.round(Math.max(60 + el.offsetHeight, at.y))}px) translate(-50%, -100%)`;
    });
  }
  function view(): Html | null {
    const context = { state, ui };
    switch (state.phase) {
      case 'title': return titleView(context);
      case 'office': case 'shift': return officeView(context);
      case 'report': return ui.trip > 0 ? h`<div></div>` : reportView(context);
      case 'ending': return endingView(context);
      case 'gameover': return gameOverView(context);
      default: return null;
    }
  }
  function draw(): void {
    dirty = false;
    syncWorld();
    const next = view();
    root.classList.toggle('empty', !next);
    root.classList.toggle('trip', ui.trip > 0);
    // Opening the doors must not redraw the panel the boss is reading.
    const group = state.phase === 'shift' ? 'office' : ui.trip > 0 ? 'trip' : state.phase;
    if (shown !== group) { screen.replaceChildren(); showTip(null); }
    shown = group;
    if (next) patch(screen, next);
    if (jump) screen.querySelector(jump)?.scrollIntoView({ inline: 'start', block: 'nearest' });
    jump = null;
  }
  return {
    mount(context) {
      ctx = context;
      ctx.root.append(root);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerdown', onMove, true);
      window.addEventListener('keydown', onKey);
    },
    update(next, _view, dt) {
      if (state !== next) dirty = true;
      state = next;
      if (queue.length) drain();
      if (ui.trip > 0 && !next.clock.paused && (ui.trip -= dt) <= 0) { dirty = true; ui.wide = false; toasts.clear(); }
      // Nobody loses the page they are reading to the countdown.
      read -= dt;
      if ((read > 0 || ui.trip > 0) && (next.phase === 'office' || next.phase === 'report') && !next.auto.held && next.auto.left < READING_SECONDS) send({ type: 'shell/setAuto', held: false });
      const glow: PickId | null = !inRoom() || !ui.closed || ui.pick ? null : ui.tool ? (ui.tool.itemId ? `furniture:${ui.tool.itemId}` : null) : lights(hovered) ? hovered : null;
      const portrait = inRoom() && !ui.closed && ui.tab === 'look';
      if (!!next.view.portrait !== portrait) ctx.dispatch({ type: 'shell/setPortrait', on: portrait });
      if ((next.view.hover ?? null) !== glow) ctx.dispatch({ type: 'shell/setHover', id: glow });
      if (moved && inRoom() && ui.tool) aim(cellOf(hovered));
      moved = false;
      // The doors stay shut while a piece of furniture is in hand and the boss is here.
      if (next.phase === 'office' && ui.tool && !document.hidden && document.hasFocus() && !next.auto.held && next.auto.left < AUTO.officeSeconds / 2) send({ type: 'shell/setAuto', held: false });
      if ((cardIn -= dt) <= 0) {
        cardIn = CARD_SECONDS;
        const step = inOffice() ? nextStep(next.business)?.id ?? '' : goal;
        // Coming back from the map, the goal button returns to a spot where something else was a moment ago.
        const map = onMap();
        if (mapped && !map) settled = performance.now() + SETTLE_MS;
        mapped = map;
        if (step !== goal) { if (goal) settled = performance.now() + SETTLE_MS; goal = step; }
        patch(card, next.phase === 'office' || next.phase === 'shift' ? h`<div class="o-corner">${next.phase === 'office' && !busy() ? requestCard(next.business) : ''}${next.phase === 'shift' ? chanceCard(next, busy()) : ''}${runCard(next, { folded: busy(), locked: performance.now() < settled, more: !!ui.open.card })}</div>` : h``);
        if (next.phase === 'report') dirty = true;
      }
      if (dirty) draw();
      if (point) pointOut();
      if (hinted) hint();
      if (next.phase === 'shift' && !onMap() && !ui.tool && pointer) document.querySelector('canvas')!.style.cursor = guestAt(pointer) !== null ? 'pointer' : '';
      if (developPhotos()) { dirty = true; cardIn = 0; }
      countCash(dt);
      if (inRoom()) decorTip();
      calm();
      placeBubbles();
      placeHint();
      frameRoom();
      if (onMap()) placeSigns();
      if (hovered && onMap()) siteTip();
      toasts.update(dt);
    },
    onEvent(event: GameEvent, next) {
      state = next;
      if (!BOSS_EVENTS.test(event.type)) return;
      dirty = true;
      cardIn = 0;
      if (event.type === 'stateReplaced') {
        ui = createUiState();
        queue.length = 0;
        hovered = null;
        toasts.clear();
      } else if (event.type === 'phaseChanged') {
        root.querySelectorAll('.o-fly').forEach((n) => n.remove());
        const { tab, closed, branchId, site, open, trend, pick, fresh, working, trip, seen, out } = ui;
        ui = { ...createUiState(), tab, closed, branchId, site, open, trend, pick, fresh, working, trip, seen, out: event.to === 'shift' ? [] : out };
        ui.open = { ...open, report: false };
        if (event.to !== 'shift') toasts.clear();
      }
      if (event.type === 'phaseChanged' && event.from === 'report') ui.working = [];
      if (next.phase === 'office' && (event.type === 'stateReplaced' || (event.type === 'phaseChanged' && event.from === 'report'))) {
        const sick = homeBranch(next.business).staff.find((s) => s.absent);
        if (sick) toasts.show({ title: `${sick.name} is off sick`, text: SICK_NEWS[sick.role], art: face(sick.look, 'sad'), bad: true });
      }
      if (event.type === 'branchOpened' && next.phase !== 'ending' && !queue.length) {
        const place = siteOf(`branch:${event.branchId}`);
        if (place) ui.site = place;
        if (place?.site === 0 || (!onMap() && (event.count <= TRIPS_UNTIL || next.business.milestones.includes(event.count)))) ui.trip = TRIP_SECONDS;
      }
      if (event.type === 'systemUnlocked' && NEWS_TABS[event.system] && !ui.fresh.includes(NEWS_TABS[event.system]!)) ui.fresh.push(NEWS_TABS[event.system]!);
      if (event.type === 'drinkServed' && next.business.week === 1 && next.shift?.totals.served === 1) toasts.show({ title: `1 guest = ${ORDERS_PER_CUSTOMER}`, text: 'Each one you see stands for a crowd', art: optionArt('roster', 'full') });
      if (event.type === 'drinkServed') {
        const whole = (event.paid + event.tip) * ORDERS_PER_CUSTOMER, kept = whole * keptShare(next.business);
        if (whole - kept > 1) fly('o-coin bill', money(whole - kept), `customer:${event.customerId}`, '[data-testid="costs"]', -34);
        if (kept > 1) fly('o-coin', `+${money(kept)}`, `customer:${event.customerId}`, '[data-testid="cash"]', whole - kept > 1 ? 34 : 0);
      }
      if (event.type === 'tipJar') pour(event.cash);
      if (event.type === 'greeted') hello(event.customerId);
      if (event.type === 'chanceTaken') {
        const e = chanceEffects(next.business, event.kind)[event.choice];
        if (e.cash) gain(`${e.cash > 0 ? '+' : ''}${money(e.cash)}`, '[data-testid="cash"]');
        if (e.stars) gain(e.stars > 0 ? '★ up' : '★ down', '[data-testid="rating"]');
        if (e.jar) gain(`+${e.jar} ★`, '[data-testid="tip-jar"]');
        if (e.morale) toasts.show({ title: e.morale > 0 ? 'The team is happier' : 'The team is tired', text: `Mood ${e.morale > 0 ? '+' : '−'}${Math.round(Math.abs(e.morale) * 100)}. Happy people work better and stay`, bad: e.morale < 0 });
      }
      if (event.type === 'guestRated') fly('o-star', '★'.repeat(event.stars), `customer:${event.customerId}`, '[data-testid="tip-jar"]');
      if (event.type === 'branchTill') bonus(`+${money(event.amount)}${innerWidth >= WIDE ? ` ${findBranch(next.business, event.branchId)?.name ?? ''}${event.cafes > 1 ? ` and ${event.cafes - 1} more` : ''}` : ''}`);
      if (next.phase === 'title' || (event.type === 'actionRejected' && event.action.startsWith('shift/'))) return;
      const toast = (event.type === 'branchOpened' && ui.wide) || (hushed && event.type === 'purchase' && event.what === 'help') ? null : toastFor(event, next);
      if (toast) toasts.show(toast);
      if (event.type === 'purchase' && toast?.art && toast.title && event.what !== 'help' && event.what !== 'raise') ui.working = [...ui.working, { what: event.what, id: event.id, name: event.what === 'course' ? COURSES[next.business.courses - 1].name : toast.title, art: toast.art, gain: gainOf(event.what, event.id, next.business) }];
      if (event.type === 'branchOpened') {
        const cafes = Number(ui.working.find((x) => x.what === 'branch')?.id ?? 0) + 1, x = findBranch(next.business, event.branchId);
        ui.working = [{ what: 'branch', id: String(cafes), name: 'New cafes', art: districtArt(x?.district ?? 1, 3, 3), gain: `${cafes} cafe${cafes > 1 ? 's' : ''}` }, ...ui.working.filter((b) => b.what !== 'branch')];
      }
      if (event.type === 'purchase' && event.what === 'course') ui.seen.barista = true;
      if (event.type === 'purchase' && event.what === 'furniture') ui.seen.floor = true;
      if (event.type === 'itemOut' && !ui.out.includes(event.item)) ui.out.push(event.item);
      if (event.type === 'purchase' && event.what === 'course') gain(`+${Math.round(drinkQuality(next.business) * 100) - Math.round((drinkQuality(next.business) - BARISTA.lift) * 100)}%`, '[data-testid="quality"]');
    },
    onPick(id, kind) {
      if (kind === 'hover' && inRoom()) { hovered = id; moved = true; return; }
      if (kind === 'down' && inRoom()) {
        const guest = state.phase === 'shift' && !ui.tool && pointer && id !== 'player' && !id?.startsWith('staff:') ? guestAt(pointer) : null;
        if (guest !== null && ui.closed) {
          if (state.business.till?.greeted.includes(guest)) return hello(guest, false);
          return greet();
        }
        return press(id);
      }
      if (!onMap()) return;
      if (kind === 'hover') { hovered = id; if (!id) showTip(null); }
      const site = kind === 'down' ? siteOf(id) : null;
      if (site) run({ type: 'ui/site', ...site });
    },
    dispose() {
      root.remove();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove, true);
      window.removeEventListener('keydown', onKey);
    },
  };
}
