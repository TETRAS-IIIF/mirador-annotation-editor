import React from 'react';
import userEvent from '@testing-library/user-event';
import HotkeysListener from '../../src/hotkeys/HotkeysListener';
import HOTKEY_ACTIONS, { findHotkeyAction, matchesHotkey } from '../../src/hotkeys/hotkeysDefinitions';
import { MAE_SELECT_TOOL_EVENT } from '../../src/hotkeys/hotkeysEvents';
import AnnotationFormOverlay from '../../src/annotationForm/AnnotationFormOverlay/AnnotationFormOverlay';
import {
  KONVA_MODE, OVERLAY_TOOL, SHAPES_TOOL, extendFreehandStroke, resolveToolForMode,
} from '../../src/annotationForm/AnnotationFormOverlay/KonvaDrawing/KonvaUtils';
import { TARGET_TOOL_STATE } from '../../src/annotationForm/AnnotationFormUtils';
import { act, render, screen } from '../test-utils';

vi.mock('mirador', async (importOriginal) => ({
  ...(await importOriginal()),
  getConfig: () => ({ annotation: {}, language: 'en' }),
  getFocusedWindowId: () => 'window',
}));

/** Redux state with the annotation editor open (or not) in window 'window' */
const stateWithEditor = (open) => ({
  companionWindows: open ? { cw: { content: 'annotationCreation', id: 'cw', position: 'right' } } : {},
  windows: { window: { companionWindowIds: open ? ['cw'] : [], id: 'window' } },
});

/** keydown-like object */
const key = (k, mods = {}) => ({
  altKey: false, ctrlKey: false, key: k, metaKey: false, shiftKey: false, ...mods,
});

describe('matchesHotkey', () => {
  it('matches letters in any case, without Ctrl or Alt', () => {
    expect(matchesHotkey(key('r'), 'R')).toBe(true);
    expect(matchesHotkey(key('R', { shiftKey: true }), 'R')).toBe(true);
    expect(matchesHotkey(key('r', { ctrlKey: true }), 'R')).toBe(false);
    expect(matchesHotkey(key('r', { altKey: true }), 'R')).toBe(false);
  });

  it('matches Ctrl combinations with Ctrl or Cmd, and checks Shift for them', () => {
    expect(matchesHotkey(key('z', { ctrlKey: true }), 'Ctrl+Z')).toBe(true);
    expect(matchesHotkey(key('z', { metaKey: true }), 'Ctrl+Z')).toBe(true);
    expect(matchesHotkey(key('Z', { ctrlKey: true, shiftKey: true }), 'Ctrl+Z')).toBe(false);
    expect(matchesHotkey(key('Z', { ctrlKey: true, shiftKey: true }), 'Ctrl+Shift+Z')).toBe(true);
    expect(matchesHotkey(key('z'), 'Ctrl+Z')).toBe(false);
  });

  it('matches named keys exactly', () => {
    expect(matchesHotkey(key('Enter'), 'Enter')).toBe(true);
    expect(matchesHotkey(key('Escape'), 'Enter')).toBe(false);
  });
});

describe('tool keys', () => {
  it.each([
    ['v', 'toolSelect'],
    ['r', 'toolRectangle'],
    ['c', 'toolCircle'],
    ['p', 'toolPolygon'],
    ['f', 'toolFreehand'],
    ['t', 'toolText'],
  ])('%s triggers %s', (k, action) => {
    expect(findHotkeyAction(key(k))).toBe(HOTKEY_ACTIONS[action]);
  });

  it('leaves Ctrl+V (paste) alone', () => {
    expect(findHotkeyAction(key('v', { ctrlKey: true }))).toBeUndefined();
  });

  it('sends the tool to the open editor', async () => {
    const listener = vi.fn();
    document.addEventListener(MAE_SELECT_TOOL_EVENT, listener);
    render(<HotkeysListener />, { preloadedState: stateWithEditor(true) });

    await userEvent.keyboard('r');

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].detail).toEqual({ tool: SHAPES_TOOL.RECTANGLE, windowId: 'window' });
    document.removeEventListener(MAE_SELECT_TOOL_EVENT, listener);
  });

  it('does nothing without an open editor, or while typing', async () => {
    const listener = vi.fn();
    document.addEventListener(MAE_SELECT_TOOL_EVENT, listener);
    const { unmount } = render(
      <>
        <HotkeysListener />
        <input aria-label="field" />
      </>,
      { preloadedState: stateWithEditor(false) },
    );
    await userEvent.keyboard('r');
    expect(listener).not.toHaveBeenCalled();
    unmount();

    render(
      <>
        <HotkeysListener />
        <input aria-label="field" />
      </>,
      { preloadedState: stateWithEditor(true) },
    );
    await userEvent.type(screen.getByLabelText('field'), 'rect');
    expect(listener).not.toHaveBeenCalled();
    document.removeEventListener(MAE_SELECT_TOOL_EVENT, listener);
  });
});

describe('resolveToolForMode', () => {
  it('only offers the tools of the toolbar of each mode', () => {
    expect(resolveToolForMode(SHAPES_TOOL.FREEHAND, KONVA_MODE.TARGET)).toBe(SHAPES_TOOL.FREEHAND);
    expect(resolveToolForMode(OVERLAY_TOOL.TEXT, KONVA_MODE.TARGET)).toBeNull();
    expect(resolveToolForMode(OVERLAY_TOOL.TEXT, KONVA_MODE.DRAW)).toBe(OVERLAY_TOOL.TEXT);
    expect(resolveToolForMode(SHAPES_TOOL.RECTANGLE, KONVA_MODE.IMAGE)).toBeNull();
  });

  it('draws an ellipse for C where the toolbar has no circle', () => {
    expect(resolveToolForMode(SHAPES_TOOL.CIRCLE, KONVA_MODE.TARGET)).toBe(SHAPES_TOOL.CIRCLE);
    expect(resolveToolForMode(SHAPES_TOOL.CIRCLE, KONVA_MODE.DRAW)).toBe(SHAPES_TOOL.ELLIPSE);
  });
});

describe('extendFreehandStroke', () => {
  it('appends the point to the last stroke without mutating the shape', () => {
    const shape = { id: 's', lines: [{ points: [0, 0, 0, 0] }], type: SHAPES_TOOL.FREEHAND };
    const next = extendFreehandStroke(shape, 5, 6);
    expect(next.lines[0].points).toEqual([0, 0, 0, 0, 5, 6]);
    expect(shape.lines[0].points).toEqual([0, 0, 0, 0]);
  });
});

describe('AnnotationFormOverlay toolbar', () => {
  /** Render the target toolbar, returning its setToolState mock */
  const renderToolbar = (toolState = TARGET_TOOL_STATE) => {
    const setToolState = vi.fn();
    render(
      <AnnotationFormOverlay
        currentShape={null}
        deleteShape={vi.fn()}
        displayMode={KONVA_MODE.TARGET}
        setToolState={setToolState}
        setViewTool={vi.fn()}
        shapes={[]}
        t={(k) => k}
        toolState={toolState}
        updateCurrentShapeInShapes={vi.fn()}
        windowId="window"
      />,
    );
    return setToolState;
  };

  it('labels every tool button', () => {
    renderToolbar({ ...TARGET_TOOL_STATE, activeTool: SHAPES_TOOL.RECTANGLE });
    ['shapes', 'select', 'delete', 'rectangle', 'circle', 'polygon', 'freehand']
      .forEach((label) => expect(screen.getByText(label)).toBeInTheDocument());
  });

  it('applies a tool key sent for its window', () => {
    const setToolState = renderToolbar();
    act(() => {
      document.dispatchEvent(new CustomEvent(MAE_SELECT_TOOL_EVENT, {
        detail: { tool: SHAPES_TOOL.FREEHAND, windowId: 'window' },
      }));
    });
    const update = setToolState.mock.calls.at(-1)[0];
    expect(update(TARGET_TOOL_STATE).activeTool).toBe(SHAPES_TOOL.FREEHAND);
  });

  it('ignores tool keys for another window or a tool it does not offer', () => {
    const setToolState = renderToolbar();
    act(() => {
      document.dispatchEvent(new CustomEvent(MAE_SELECT_TOOL_EVENT, {
        detail: { tool: SHAPES_TOOL.RECTANGLE, windowId: 'other' },
      }));
      document.dispatchEvent(new CustomEvent(MAE_SELECT_TOOL_EVENT, {
        detail: { tool: OVERLAY_TOOL.TEXT, windowId: 'window' },
      }));
    });
    expect(setToolState).not.toHaveBeenCalled();
  });
});
