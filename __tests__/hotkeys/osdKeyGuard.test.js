import React from 'react';
import HotkeysListener from '../../src/hotkeys/HotkeysListener';
import { guardViewerKeys, isHandledByMae } from '../../src/hotkeys/osdKeyGuard';
import { MAE_SELECT_TOOL_EVENT } from '../../src/hotkeys/hotkeysEvents';
import { act, render } from '../test-utils';

/** Minimal OpenSeadragon viewer: a focusable canvas raising canvas-key on keydown, like OSD */
function fakeViewer() {
  const handlers = [];
  const canvas = document.createElement('div');
  canvas.tabIndex = 0;
  document.body.appendChild(canvas);
  const viewer = {
    addHandler: vi.fn((name, fn) => handlers.push(fn)),
    canvas,
    osdActions: [],
    removeHandler: vi.fn((name, fn) => handlers.splice(handlers.indexOf(fn), 1)),
  };
  canvas.addEventListener('keydown', (originalEvent) => {
    const args = { originalEvent, preventDefaultAction: false };
    handlers.forEach((fn) => fn(args));
    if (!args.preventDefaultAction) viewer.osdActions.push(originalEvent.key);
  });
  return viewer;
}

const refs = {};
vi.mock('mirador', async (importOriginal) => ({
  ...(await importOriginal()),
  getConfig: () => ({ annotation: {} }),
  getFocusedWindowId: () => 'window',
  getSelectedAnnotationId: () => null,
  OSDReferences: { get: (windowId) => refs[windowId] },
}));

/** Press a key on the viewer's canvas; it bubbles to the document, like a real key */
const press = (viewer, key) => act(() => {
  viewer.canvas.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key }));
});

/** Redux state, with or without an open editor */
const state = (editorOpen) => ({
  companionWindows: editorOpen ? { cw: { content: 'annotationCreation', id: 'cw' } } : {},
  windows: { window: { companionWindowIds: editorOpen ? ['cw'] : [], id: 'window' } },
});

describe('guardViewerKeys', () => {
  it('cancels the viewer action only for keys MAE used, and removes its handler', () => {
    const viewer = fakeViewer();
    const unguard = guardViewerKeys(viewer, 'window', (e) => e.key === 'r');

    press(viewer, 'r');
    press(viewer, 'f');
    expect(viewer.osdActions).toEqual(['f']);

    unguard();
    expect(viewer.removeHandler).toHaveBeenCalledWith('canvas-key', expect.any(Function));
    press(viewer, 'r');
    expect(viewer.osdActions).toEqual(['f', 'r']);
  });

  it('marks the used event so the document listener skips it', () => {
    const viewer = fakeViewer();
    guardViewerKeys(viewer, 'window', () => true);
    const seen = [];
    /** Document listener */
    const onKey = (e) => seen.push(isHandledByMae(e));
    document.addEventListener('keydown', onKey);
    press(viewer, 'r');
    document.removeEventListener('keydown', onKey);
    expect(seen).toEqual([true]);
  });
});

describe('HotkeysListener with an OpenSeadragon viewer', () => {
  let viewer;
  let toolEvents;
  /** Count select-tool events */
  const onTool = () => { toolEvents += 1; };

  beforeEach(() => {
    viewer = fakeViewer();
    refs.window = { current: viewer };
    toolEvents = 0;
    document.addEventListener(MAE_SELECT_TOOL_EVENT, onTool);
  });
  afterEach(() => document.removeEventListener(MAE_SELECT_TOOL_EVENT, onTool));

  it('picks the tool once and keeps OpenSeadragon from rotating, with an editor open', () => {
    render(<HotkeysListener />, { preloadedState: state(true) });
    press(viewer, 'r');
    expect(toolEvents).toBe(1);
    expect(viewer.osdActions).toEqual([]);
  });

  it('leaves r and f to OpenSeadragon without an editor', () => {
    render(<HotkeysListener />, { preloadedState: state(false) });
    press(viewer, 'r');
    press(viewer, 'f');
    expect(toolEvents).toBe(0);
    expect(viewer.osdActions).toEqual(['r', 'f']);
  });

  it('a opens the editor instead of panning, and pans once an editor is open', () => {
    const { store } = render(<HotkeysListener />, { preloadedState: state(false) });
    const dispatch = vi.spyOn(store, 'dispatch');
    press(viewer, 'a');
    expect(viewer.osdActions).toEqual([]);
    expect(dispatch).toHaveBeenCalledTimes(1);

    dispatch.mockClear();
    viewer.osdActions = [];
    const second = fakeViewer();
    refs.window = { current: second };
    render(<HotkeysListener />, { preloadedState: state(true) });
    press(second, 'a');
    expect(second.osdActions).toEqual(['a']);
  });

  it('guards a viewer created after mounting, once it gets the focus', () => {
    refs.window = undefined;
    render(<HotkeysListener />, { preloadedState: state(true) });
    refs.window = { current: viewer };
    act(() => viewer.canvas.focus());
    press(viewer, 'r');
    expect(viewer.osdActions).toEqual([]);
    expect(toolEvents).toBe(1);
  });
});
