import * as THREE from 'three';
import { createAudio } from './audio';
import { setNight } from './bricks';
import type { Action, ActionResult, GameEvent, GameState, PickId, ShiftAction, UiContext, UiModule, ViewId, WorldModule, WorldView } from './contract';
import { AUTO, TICK } from './data';
import { FIXTURES, type FixtureName, makeFixture } from './fixtures';
import { CameraRig } from './render/cameraRig';
import { Picker } from './render/picker';
import { createPipeline, type Pipeline } from './render/post';
import { clearSave, readSave, writeSave } from './save';
import { fail, OK } from './selectors';
import { createShell, showNoWebgl } from './shell';
import { businessSim } from './sim/business';
import { shiftSim } from './sim/shift';
import { createGameState } from './state';
import { installTestHook } from './testHook';
import { createOfficeUi } from './ui/office';
import { createShiftUi } from './ui/shift';
import { makeView } from './view';
import { createCafe } from './world/cafe';
import { createCity } from './world/city';
import { createMap } from './world/map';

const params = new URLSearchParams(location.search);
const testMode = params.has('test');
const seedParam = Number(params.get('seed') ?? NaN);
const fixedSpeed = params.has('speed') ? Number(params.get('speed')) : null;
const freshSeed = () => (Number.isFinite(seedParam) ? seedParam : (Date.now() % 2 ** 31) | 0);
const LAYOUT_ACTIONS = new Set<Action['type']>(['office/placeItem', 'office/moveItem', 'office/sellItem', 'office/returnItem', 'office/setFloor', 'office/setWall']);
const isMapView = (v: ViewId) => v === 'map' || v === 'flyover';

function boot(pipeline: Pipeline): void {
  const { renderer } = pipeline;
  let resumePhase: GameState['phase'] = 'office';
  let state = initialState();
  let events: GameEvent[] = [];
  const log: GameEvent[] = [];

  const streetScene = new THREE.Scene(), mapScene = new THREE.Scene();
  streetScene.environment = mapScene.environment = pipeline.environment;
  const ctx = { renderer, lowDetail: testMode };
  const city = createCity(ctx), cafe = createCafe(ctx), map = createMap(ctx);
  streetScene.add(city.group, cafe.group);
  mapScene.add(map.group);
  const worlds: WorldModule[] = [city, cafe, map];
  const rig = new CameraRig();
  const picker = new Picker(rig.camera);
  const audio = createAudio();
  const uis: UiModule[] = [createShiftUi(), createOfficeUi()];
  const sceneNow = () => (isMapView(state.view.camera) ? mapScene : streetScene);
  let realTime = 0;
  let view: WorldView = makeView(state, 0, testMode);

  function newState(seed: number): GameState {
    const s = createGameState(seed, businessSim.createInitialState(seed));
    s.clock.speed = fixedSpeed ?? s.settings.speed;
    return s;
  }
  function initialState(): GameState {
    const fixture = params.get('fixture') as FixtureName | null;
    if (fixture && FIXTURES.includes(fixture)) {
      const s = makeFixture(fixture, Number.isFinite(seedParam) ? seedParam : 1);
      s.clock = { tick: 0, paused: false, speed: fixedSpeed ?? s.settings.speed };
      return s;
    }
    const loaded = readSave();
    if (loaded.kind === 'ok') {
      const s = loaded.state;
      s.clock = { tick: s.clock.tick, paused: false, speed: fixedSpeed ?? s.settings.speed };
      s.boot = { hasSave: true, canSave: true, notice: null };
      s.view.camera = s.phase === 'ending' ? 'flyover' : 'street';
      resumePhase = s.phase;
      if (!testMode) s.phase = 'title';
      return s;
    }
    const s = newState(freshSeed());
    s.boot.canSave = loaded.kind !== 'blocked';
    if (loaded.kind === 'bad') s.boot.notice = 'Your save could not be read, so this is a new game.';
    if (!testMode) s.phase = 'title';
    return s;
  }

  const emit = (event: GameEvent) => { events.push(event); };
  /** Events reach listeners only after the tick or action that raised them is complete. */
  function flush(): void {
    while (events.length) {
      const batch = events;
      events = [];
      for (const event of batch) {
        log.push(event);
        if (log.length > 4000) log.shift();
        for (const target of [...worlds, ...uis, audio]) target.onEvent(event, state);
      }
    }
  }
  function setCamera(to: ViewId): void {
    if (state.view.camera === to) return;
    state.view.camera = to;
    emit({ type: 'cameraChanged', to });
  }
  function afterPhase(from: GameState['phase']): void {
    if (state.phase === from) return;
    // The 100th cafe can be bought in the middle of a week. That week starts again after the ending.
    if (state.phase !== 'shift') { state.shift = null; businessSim.closeTill(state.business); }
    state.view.hover = null;
    state.auto = { left: state.phase !== 'report' ? AUTO.officeSeconds : state.business.history.length <= AUTO.slowReports ? AUTO.slowSeconds : AUTO.reportSeconds, held: state.phase === 'office' && state.business.week === 1 && !state.business.history.length };
    emit({ type: 'phaseChanged', from, to: state.phase });
    setCamera(state.phase === 'ending' ? 'flyover' : 'counter');
  }
  function save(): void {
    if (state.phase === 'title') return;
    const ok = writeSave(state);
    state.boot.canSave = ok;
    state.boot.hasSave ||= ok;
    emit({ type: ok ? 'saved' : 'saveFailed' });
  }
  function replaceState(next: GameState): void {
    state = next;
    resumePhase = next.phase;
    events = [];
    emit({ type: 'stateReplaced' });
    flush();
  }

  function startShift(): ActionResult {
    if (state.phase !== 'office') return fail('Finish what you are doing first.');
    const cash = state.business.cash, setup = businessSim.prepareShift(state, emit);
    state.shift = shiftSim.create(setup);
    state.phase = 'shift';
    state.view.ghost = null;
    emit({ type: 'shiftStarted', week: setup.week, branchId: setup.branchId });
    businessSim.openTill(state.business, setup.branchId, cash - state.business.cash);
    return OK;
  }
  function apply(action: Action): ActionResult {
    if (action.type.startsWith('shift/')) {
      if (!state.shift || state.phase !== 'shift') return fail('The cafe is closed.');
      if (state.clock.paused) return fail('The game is paused.');
      return shiftSim.act(state.shift, action as ShiftAction, emit);
    }
    switch (action.type) {
      case 'office/startShift': return startShift();
      case 'shell/newGame': {
        clearSave();
        const { settings } = state;
        const next = newState(freshSeed());
        next.settings = { ...settings };
        next.clock.speed = fixedSpeed ?? settings.speed;
        next.boot.canSave = state.boot.canSave;
        const from = state.phase;
        replaceState(next);
        emit({ type: 'phaseChanged', from, to: next.phase });
        return OK;
      }
      case 'shell/continue': {
        if (state.phase !== 'title' || !state.boot.hasSave) return fail('There is no saved game.');
        state.phase = resumePhase;
        return OK;
      }
      case 'shell/setPaused': state.clock.paused = action.paused; return OK;
      case 'shell/setMuted': state.settings.muted = action.muted; return OK;
      case 'shell/setSpeed':
        state.settings.speed = action.speed;
        if (fixedSpeed === null) state.clock.speed = action.speed;
        return OK;
      case 'shell/setBusy': state.auto.busy = action.busy; return OK;
      case 'shell/setPortrait': state.view.portrait = action.on; return OK;
      case 'shell/setHover': state.view.hover = action.id; return OK;
      case 'shell/setAuto': state.auto = { busy: state.auto.busy, left: state.phase === 'report' ? AUTO.reportSeconds : AUTO.officeSeconds, held: action.held }; return OK;
      case 'shell/setCamera': setCamera(action.camera); return OK;
      case 'shell/selectSite': state.view.selectedSite = { district: action.district, site: action.site, closeUp: action.closeUp }; return OK;
      case 'shell/setGhost': state.view.ghost = action.ghost; return OK;
      case 'shell/clearSite': state.view.selectedSite = null; return OK;
      default: {
        if (state.phase === 'title') return fail('Start a game first.');
        return businessSim.act(state, action as Parameters<typeof businessSim.act>[1], emit);
      }
    }
  }
  function dispatch(action: Action): ActionResult {
    const from = state.phase;
    const result = apply(action);
    if (result.ok && state.shift && state.phase === 'shift' && LAYOUT_ACTIONS.has(action.type)) shiftSim.relayout(state.shift, state.business.layout);
    if (!result.ok) emit({ type: 'actionRejected', action: action.type, reason: result.reason });
    afterPhase(from);
    if (result.ok && (action.type.startsWith('office/') || action.type === 'shell/setMuted' || action.type === 'shell/setSpeed' || action.type === 'shell/newGame')) save();
    flush();
    return result;
  }
  function closeShift(result: NonNullable<GameState['shift']>['result']): void {
    if (!result) throw new Error('A finished shift has no result');
    const from = state.phase;
    state.shift = null;
    businessSim.finishShift(state, result, emit);
    afterPhase(from);
    save();
  }
  /** With the boss in another tab or window, open requests get their default answer when the week starts. */
  const away = () => document.hidden || !document.hasFocus();
  /** Nothing starts or ends behind an open menu while somebody reads it. */
  const reading = () => !!state.auto.busy && !away();
  /** Nobody has to press anything for the next week to come. */
  function autoRun(): void {
    const { phase, auto, business } = state;
    if (auto.held || (phase === 'office' && reading()) || (phase !== 'report' && phase !== 'office') || (phase === 'office' && business.inbox.length && !away())) return;
    // Counts in real seconds, so a fast game still leaves time to read.
    auto.left -= TICK / Math.max(1, state.clock.speed);
    if (auto.left <= 0) dispatch({ type: phase === 'report' ? 'office/closeReport' : 'office/startShift' });
  }
  function tick(): void {
    if (state.clock.paused) return;
    state.clock.tick++;
    if (state.phase === 'shift' && state.shift) {
      if (state.shift.status === 'done' && reading()) return;
      shiftSim.tick(state.shift, TICK, emit);
      businessSim.runTill(state.business, state.shift, emit);
      if (state.shift.status === 'done' && !reading()) closeShift(state.shift.result);
    } else autoRun();
    flush();
  }

  const layer = document.createElement('div');
  layer.className = 'layer';
  document.body.append(layer);
  const uiContext: UiContext = {
    root: layer, dispatch, testMode,
    project(id) {
      const p = cafe.getPoint?.(id) ?? map.getPoint?.(id) ?? city.getPoint?.(id) ?? picker.center(id, sceneNow());
      return p ? picker.toScreen(p) : null;
    },
    pan(x, y) {
      rig.slide(x, y, testMode);
      return rig.pan;
    },
  };
  for (const ui of uis) ui.mount(uiContext);
  const shell = createShell(dispatch);

  const canvas = renderer.domElement;
  let pressed: PickId | null = null;
  let pointer: { x: number; y: number } | null = null;
  let hovered: PickId | null = null;
  const tell = (id: PickId | null, kind: 'down' | 'up' | 'hover') => { for (const ui of uis) ui.onPick(id, kind, state); };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || state.clock.paused) return;
    pressed = picker.at(e.clientX, e.clientY, sceneNow());
    tell(pressed, 'down');
  });
  window.addEventListener('pointerup', () => { if (pressed) tell(pressed, 'up'); pressed = null; });
  canvas.addEventListener('pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerleave', () => { pointer = null; hovered = null; tell(null, 'hover'); });
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
  window.addEventListener('resize', () => pipeline.resize());

  function present(dt: number, draw = true): void {
    if (!state.clock.paused) realTime += dt;
    view = makeView(state, realTime, testMode);
    if (view.camera === 'map') view = { ...view, night: Math.min(view.night, 0.35), hour: Math.min(view.hour, 17) };
    setNight(view.night);
    streetScene.environmentIntensity = mapScene.environmentIntensity = 0.42 - view.night * 0.3;
    const worldDt = state.clock.paused ? 0 : dt;
    const onMap = isMapView(view.camera);
    if (onMap) map.update(state, view, worldDt);
    else { city.update(state, view, worldDt); cafe.update(state, view, worldDt); }
    for (const ui of uis) ui.update(state, view, dt);
    audio.update(state, view, dt);
    shell.update(state);
    const anchor = worlds.map((w) => w.anchors[view.camera]).find(Boolean);
    if (anchor) rig.go(anchor, testMode || onMap !== wasMap);
    wasMap = onMap;
    rig.update(dt);
    if (pointer) {
      const id = picker.at(pointer.x, pointer.y, sceneNow());
      pointer = null;
      if (id !== hovered) {
        hovered = id;
        canvas.style.cursor = id ? 'pointer' : '';
        tell(id, 'hover');
      }
    }
    // The UI may have changed the view after the worlds moved their cameras, so this frame still shows the old one.
    if (draw) pipeline.render(onMap ? mapScene : streetScene, rig.camera, view.night, rig.tilt);
  }
  let wasMap = isMapView(state.view.camera);
  let last = performance.now(), owed = 0;
  function frame(now: number): void {
    const dt = elapsed(now, 0.1);
    pipeline.measure(dt);
    advance(dt);
    present(dt);
    requestAnimationFrame(frame);
  }
  function elapsed(now: number, most: number): number {
    const dt = Math.min(most, Math.max(0, (now - last) / 1000));
    last = now;
    return dt;
  }
  function advance(dt: number): void {
    if (state.clock.paused) return;
    owed += dt * state.clock.speed;
    while (owed >= TICK && !state.clock.paused) { tick(); owed -= TICK; }
  }
  /** A hidden tab gets no frames and its own timers slow down to one a minute. A worker's timer keeps its pace. */
  function runHidden(): void {
    if (!document.hidden) return;
    const dt = elapsed(performance.now(), 2);
    advance(dt);
    present(Math.min(0.1, dt), false);
  }
  const heart = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 100)'], { type: 'text/javascript' })));
  heart.onmessage = runHidden;
  if (testMode) {
    installTestHook({
      getState: () => state, dispatch, tick, present: () => present(TICK), replaceState, newState, save, log, closeShift,
      clickPoint: (id) => { present(TICK); return picker.clickPoint(id, sceneNow()); },
      renderInfo: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    });
  }
  if (state.phase === 'shift') setCamera('counter');
  flush();
  requestAnimationFrame(frame);
  document.documentElement.dataset.ready = 'true';
}

let pipeline: Pipeline | null = null;
try {
  // Three.js logs a console error when creation fails, so ask first.
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('no WebGL');
  pipeline = createPipeline(document.querySelector<HTMLCanvasElement>('#game')!, testMode);
} catch {
  showNoWebgl();
}
if (pipeline) boot(pipeline);
