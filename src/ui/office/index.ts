/** The boss's screens: title, spending panels beside the live cafe, weekly report, ending and game over. */
import type { Action, DecorGhost, FurnitureKind, GameEvent, GameState, GridCell, PickId, StaffRole, SystemId, UiContext, UiModule } from '../../contract';
import { AUTO, CURRENCY, DISTRICTS, QUIT_MORALE, ROLE_NAMES, ROLES, STAFF_LEVELS } from '../../data';
import { FURNITURE, GRID, sameCell, seatsOf, STAFF_SPOTS } from '../../floor';
import { branchCost, branchId, findBranch, hasSystem, homeBranch } from '../../selectors';
import { cellUnder, freeSpot, itemAt, itemOf, nextRot, pickUp, previewOf, sameGhost, spotAt, targetOf, turnInPlace } from './decor';
import { h, type Html, patch } from './html';
import { bestSite, money } from './model';
import { face } from './parts';
import './office.css';
import { createToasts, toastFor } from './toasts';
import { type Command, createUiState, type Pick, type Tab, type UiState } from './uiState';
import { officeView } from './views/office';
import { requestCard } from './views/requests';
import { runCard } from './views/runCard';
import { reportView } from './views/report';
import { endingView, gameOverView, titleView } from './views/screens';

const NEWS_TABS: Partial<Record<SystemId, Tab>> = { 'review-replies': 'reviews', suppliers: 'supply', contracts: 'supply' };
/** Every accepted action saves the game, so long lists are spread over frames. */
const ACTIONS_PER_FRAME = 5;
const DRAG_PIXELS = 6, CARD_SECONDS = 0.2;
/** Events of the busy cafe floor. They change nothing on these screens. */
const BOSS_EVENTS = /^(purchase|branch|district|milestone|staff|stock|system|phase|state|week|news|camera|grand|action|bills|tip|guestRated|drinkServed)/;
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
  root.append(...Object.values(bubbles), screen, card, tip, toasts.el);
  let ctx: UiContext;
  let state: Readonly<GameState>;
  let ui: UiState = createUiState();
  /** Part of a menu to bring into view after the next redraw. */
  let jump: string | null = null;
  let cardIn = 0, dirty = true, shown: string | null = null, hovered: PickId | null = null;
  /** Last pointer position over the 3D view, null over a panel. */
  let pointer: { x: number; y: number } | null = null, moved = false;
  const queue: Action[] = [];

  const send = (action: Action) => { dirty = true; return ctx.dispatch(action); };
  function openTab(tab: Tab, branch?: string): void {
    ui.tab = tab;
    ui.fresh = ui.fresh.filter((t) => t !== tab);
    ui.closed = false;
    ui.tool = ui.pick = ui.peek = null;
    ui.refusal = null;
    showTip(null);
    if (branch) ui.branchId = branch;
    if (tab === 'city') ui.site ??= bestSite(state.business);
  }
  function run(command: Command): void {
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
      case 'ui/close': ui.closed = true; ui.tool = null; return;
      case 'ui/branch': ui.branchId = command.branchId; return;
      case 'ui/site': ui.site = { district: command.district, site: command.site }; ui.buyCount = 1; if (ui.tab !== 'city') openTab('city'); return;
      case 'ui/buyCount': ui.buyCount = command.count; return;
      case 'ui/confirm': ui.confirm = command.key; return;
      case 'ui/toggle': ui.open[command.key] = command.open; return;
      case 'ui/reportDetails': ui.open.report = !ui.open.report; if (ui.open.report) send({ type: 'shell/setAuto', held: true }); return;
      case 'ui/trend': ui.trend = command.trend; return;
      case 'ui/reportBranch': ui.reportBranch = command.branchId; return;
      case 'ui/loan': ui.loan = command.amount; return;
      case 'ui/batch': queue.push(...command.actions); ui.buyCount = 1; return drain();
      case 'ui/pick': return select(command.pick);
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
      case 'ui/putDown': return select(null);
      case 'ui/turn': return turn();
      case 'ui/sell': {
        const id = ui.tool?.itemId;
        if (id && send({ type: 'office/sellItem', itemId: id }).ok) ui.tool = null;
        return;
      }
      default: {
        const done = send(command);
        if (command.type !== 'office/promote' || !done.ok) return;
        const s = findBranch(state.business, command.branchId)?.staff.find((x) => x.id === command.staffId);
        if (s) toasts.show({ big: true, title: 'Level up!', text: `${s.name}: ${STAFF_LEVELS[(s.level ?? 1) - 1]}`, art: face(s.look) });
      }
    }
  }
  /** One thing at a time: a choice in the room folds the panel away. */
  function select(pick: Pick | null): void {
    ui.pick = pick;
    ui.tool = ui.peek = null;
    ui.refusal = null;
    if (pick) ui.closed = true;
  }
  /** Stops at the first refusal: the rest of a list would fail for the same reason. */
  function drain(): void {
    for (let i = 0; i < ACTIONS_PER_FRAME && queue.length; i++) if (!send(queue.shift()!).ok) queue.length = 0;
  }

  const element = (e: Event) => (e.target instanceof Element ? e.target : null);
  root.addEventListener('click', (e) => {
    const target = element(e)?.closest<HTMLElement>('[data-cmd]');
    if (target && !target.hasAttribute('disabled')) run(JSON.parse(target.dataset.cmd!) as Command);
  });
  root.addEventListener('change', (e) => {
    const select = element(e)?.closest<HTMLSelectElement>('select[data-change]');
    if (select) run({ type: 'ui/branch', branchId: select.value });
  });
  function showTip(text: string | null, x = 0, y = 0): void {
    tip.hidden = !text;
    if (!text) return;
    if (tip.textContent !== text) tip.textContent = text;
    const half = tip.offsetWidth / 2 + 8;
    tip.style.transform = `translate(${Math.min(innerWidth - half, Math.max(half, x))}px, ${Math.max(tip.offsetHeight + 10, y)}px) translate(-50%, calc(-100% - 8px))`;
  }
  root.addEventListener('pointerover', (e) => {
    const peek = (element(e)?.closest<HTMLElement>('[data-peek]')?.dataset.peek ?? null) as FurnitureKind | null;
    if (peek !== ui.peek) { ui.peek = peek; dirty = true; }
    const target = element(e)?.closest<HTMLElement>('[data-tip]');
    if (!target) return showTip(null);
    const box = target.getBoundingClientRect();
    showTip(target.getAttribute('data-tip'), box.left + box.width / 2, box.top);
  });
  root.addEventListener('pointerleave', () => showTip(null));

  /** Something earned travels from the guest to the place that counts it. */
  function fly(kind: string, text: string, from: PickId, to: string): void {
    const start = ctx.project(from), box = root.querySelector(to)?.getBoundingClientRect();
    if (state.phase !== 'shift' || !start?.visible || !box || onMap()) return;
    const node = Object.assign(document.createElement('span'), { className: `o-fly ${kind}`, textContent: text });
    node.setAttribute('aria-hidden', 'true');
    root.append(node);
    const x = box.left + 24, y = box.top + box.height / 2;
    node.animate([{ transform: `translate(${start.x}px, ${start.y - 60}px) scale(.6)`, opacity: 0 }, { transform: `translate(${start.x}px, ${start.y - 90}px) scale(1.25)`, opacity: 1, offset: 0.25 }, { transform: `translate(${start.x}px, ${start.y - 90}px) scale(1.1)`, opacity: 1, offset: 0.45 }, { transform: `translate(${x}px, ${y}px) scale(.6)`, opacity: 0.6 }], { duration: 1100, easing: 'ease-in-out' }).finished.finally(() => node.remove());
  }
  /** Takings of the other cafes drop in under the cash. */
  function bonus(text: string): void {
    const box = root.querySelector('[data-testid="cash"]')?.getBoundingClientRect();
    if (!box) return;
    const node = Object.assign(document.createElement('span'), { className: 'o-fly o-bonus num', textContent: text });
    root.append(node);
    node.animate([{ transform: `translate(${box.left - 20}px, ${box.bottom + 46}px)`, opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.7 }, { transform: `translate(${box.left - 20}px, ${box.bottom + 2}px)`, opacity: 0 }], { duration: 1900, easing: 'ease-out' }).finished.finally(() => node.remove());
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
  }

  /** The room can be clicked whenever it shows, before opening and during the day. */
  const inRoom = () => (state?.phase === 'office' || state?.phase === 'shift') && !onMap();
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
    const person = hovered?.startsWith('staff:') ? homeBranch(state.business).staff.find((s) => s.role === hovered!.slice(6))?.name : hovered === 'player' ? 'Head barista' : null;
    showTip(ui.tool ? ui.refusal ?? previewOf(state.business, ui.tool).problem : standing ? FURNITURE[standing.kind].name : person ?? null, pointer.x, pointer.y - 8);
  }
  const onMove = (e: PointerEvent) => { pointer = e.target instanceof HTMLCanvasElement ? { x: e.clientX, y: e.clientY } : null; moved = true; };
  const running = () => state?.phase === 'office' || state?.phase === 'shift' || state?.phase === 'report';
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && inRoom() && (ui.tool || ui.pick)) { if (!e.repeat) run({ type: 'ui/putDown' }); return; }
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
  const onMap = () => (state?.phase === 'office' || state?.phase === 'shift') && !ui.closed && ui.tab === 'city';
  function syncWorld(): void {
    if (state.phase !== 'office' && state.phase !== 'shift') return;
    const camera = onMap() ? 'map' : 'counter';
    if (state.view.camera !== camera) ctx.dispatch({ type: 'shell/setCamera', camera });
    const ghost = inRoom() ? ghostNow() : null;
    if (!sameGhost(state.view.ghost, ghost)) ctx.dispatch({ type: 'shell/setGhost', ghost });
    const now = state.view.selectedSite, want = onMap() ? ui.site : null;
    if (want && (now?.district !== want.district || now.site !== want.site)) ctx.dispatch({ type: 'shell/selectSite', ...want });
    else if (!want && now) ctx.dispatch({ type: 'shell/clearSite' });
  }
  function ghostNow(): DecorGhost | null {
    const b = state.business, { pick, peek } = ui;
    if (ui.tool || pick?.kind !== 'cell') return previewOf(b, ui.tool).ghost;
    const spot = peek && spotAt(b, peek, pick);
    return spot ? { kind: peek, ...spot, valid: FURNITURE[peek!].cost <= b.cash, itemId: null } : { kind: null, col: pick.col, row: pick.row, rot: 0, valid: true, itemId: null };
  }
  /** Empty roles and unhappy people call for the boss from where they stand. */
  function placeBubbles(): void {
    const b = state.business, home = homeBranch(b), show = inRoom() && hasSystem(b, 'hiring');
    for (const role of ROLES) {
      const el = bubbles[role], s = home.staff.find((x) => x.role === role), text = !show ? '' : !s ? '+ Hire' : s.morale < QUIT_MORALE ? '!' : '';
      const at = text ? ctx.project(s ? `staff:${role}` : `cell:${STAFF_SPOTS[role].col}:${STAFF_SPOTS[role].row}`) : null;
      el.hidden = !at?.visible;
      if (!at?.visible) continue;
      if (el.textContent !== text) { el.textContent = text; el.setAttribute('aria-label', s ? `${s.name} may quit` : `Hire for ${ROLE_NAMES[role].toLowerCase()}`); el.classList.toggle('warn', !!s); }
      el.style.transform = `translate(${at.x}px, ${at.y - 14}px) translate(-50%, -100%)`;
    }
  }
  function view(): Html | null {
    const context = { state, ui };
    switch (state.phase) {
      case 'title': return titleView(context);
      case 'office': case 'shift': return officeView(context);
      case 'report': return reportView(context);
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
    // Opening the doors must not redraw the panel the boss is reading.
    const group = state.phase === 'shift' ? 'office' : state.phase;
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
      if (moved && inRoom() && ui.tool) aim(cellOf(hovered));
      moved = false;
      // The doors stay shut while a piece of furniture is in hand and the boss is here.
      if (next.phase === 'office' && ui.tool && !document.hidden && document.hasFocus() && !next.auto.held && next.auto.left < AUTO.officeSeconds / 2) send({ type: 'shell/setAuto', held: false });
      if ((cardIn -= dt) <= 0) {
        cardIn = CARD_SECONDS;
        patch(card, next.phase === 'office' || next.phase === 'shift' ? h`<div class="o-corner">${next.phase === 'office' ? requestCard(next.business) : ''}${runCard(next)}</div>` : h``);
        if (next.phase === 'report') dirty = true;
      }
      if (dirty) draw();
      countCash(dt);
      if (inRoom()) decorTip();
      placeBubbles();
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
        const { tab, closed, branchId, site, open, trend, pick, fresh } = ui;
        ui = { ...createUiState(), tab, closed, branchId, site, open, trend, pick, fresh };
        toasts.clear();
      }
      if (event.type === 'systemUnlocked' && NEWS_TABS[event.system] && !ui.fresh.includes(NEWS_TABS[event.system]!)) ui.fresh.push(NEWS_TABS[event.system]!);
      if (event.type === 'drinkServed') fly('o-coin', CURRENCY, `customer:${event.customerId}`, '[data-testid="cash"]');
      if (event.type === 'guestRated') fly('o-star', '★'.repeat(event.stars), `customer:${event.customerId}`, '[data-testid="tip-jar"]');
      if (event.type === 'branchTill') bonus(`+${money(event.amount)} ${findBranch(next.business, event.branchId)?.name ?? ''}`);
      if (next.phase === 'title' || (event.type === 'actionRejected' && event.action.startsWith('shift/'))) return;
      const toast = toastFor(event, next);
      if (toast) toasts.show(toast);
    },
    onPick(id, kind) {
      if (kind === 'hover' && inRoom()) { hovered = id; moved = true; return; }
      if (kind === 'down' && inRoom()) return press(id);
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
