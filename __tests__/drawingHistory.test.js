import React from 'react';
import userEvent from '@testing-library/user-event';
import {
  canRedo, canUndo, createDrawingHistory, HISTORY_LIMIT, recordShapes, redoHistory, undoHistory,
} from '../src/annotationForm/AnnotationFormOverlay/KonvaDrawing/drawingHistory';
import { TargetSpatialInput } from '../src/annotationForm/templates/templateComponents/TargetSpatialInput';
import HotkeysListener from '../src/hotkeys/HotkeysListener';
import {
  MAE_DELETE_SHAPE_EVENT, MAE_REDO_EVENT, MAE_UNDO_EVENT,
} from '../src/hotkeys/hotkeysEvents';
import {
  act, render, screen, waitFor,
} from './test-utils';

vi.mock('mirador', async (importOriginal) => ({
  ...(await importOriginal()),
  getFocusedWindowId: () => 'window',
}));

const A = { id: 'a', type: 'rectangle', x: 1 };
const B = { id: 'b', type: 'rectangle', x: 2 };

describe('drawingHistory', () => {
  it('undoes and redoes recorded changes', () => {
    let h = createDrawingHistory([A]);
    expect(canUndo(h)).toBe(false);
    h = recordShapes(h, [A, B]);
    expect(canUndo(h)).toBe(true);

    const undone = undoHistory(h);
    expect(undone.shapes).toEqual([A]);
    expect(canRedo(undone.history)).toBe(true);

    const redone = redoHistory(undone.history);
    expect(redone.shapes).toEqual([A, B]);
    expect(canRedo(redone.history)).toBe(false);
  });

  it('ignores unchanged shapes and clears redo on a new change', () => {
    let h = createDrawingHistory([A]);
    expect(recordShapes(h, [{ ...A }])).toBe(h);
    h = recordShapes(h, [A, B]);
    h = undoHistory(h).history;
    h = recordShapes(h, [B]);
    expect(canRedo(h)).toBe(false);
    expect(undoHistory(h).shapes).toEqual([A]);
  });

  it('keeps a copy of the shapes, safe from later mutations', () => {
    const shape = { ...A };
    let h = createDrawingHistory([shape]);
    shape.x = 99;
    h = recordShapes(h, [shape]);
    expect(undoHistory(h).shapes[0].x).toBe(1);
  });

  it('keeps at most HISTORY_LIMIT steps', () => {
    let h = createDrawingHistory([]);
    for (let i = 1; i <= HISTORY_LIMIT + 10; i += 1) h = recordShapes(h, [{ id: `${i}` }]);
    expect(h.past).toHaveLength(HISTORY_LIMIT);
  });

  it('returns null when there is nothing to undo or redo', () => {
    const h = createDrawingHistory([]);
    expect(undoHistory(h)).toBeNull();
    expect(redoHistory(h)).toBeNull();
  });
});

describe('TargetSpatialInput undo/redo', () => {
  const playerReferences = {
    getContainer: () => null,
    getOverlayGeometry: () => undefined,
    getScale: () => 1,
    media: { current: null },
  };

  /** Render the target input with shapes A and B, A selected (editMode) */
  const renderInput = () => {
    const setTargetDrawingState = vi.fn();
    render(
      <>
        <HotkeysListener />
        <TargetSpatialInput
          playerReferences={playerReferences}
          setTargetDrawingState={setTargetDrawingState}
          targetDrawingState={{ shapes: [A, B] }}
          windowId="window"
        />
      </>,
      {
        preloadedState: {
          companionWindows: { cw: { content: 'annotationCreation', id: 'cw', position: 'right' } },
          config: { annotation: { editMode: true } },
          windows: { window: { companionWindowIds: ['cw'], id: 'window' } },
        },
      },
    );
    /** Ids of the shapes last sent to the form */
    const lastIds = () => setTargetDrawingState.mock.calls.at(-1)[0].drawingState.shapes
      .map((s) => s.id);
    return lastIds;
  };

  it('undoes and redoes a deleted shape with the events', async () => {
    const lastIds = renderInput();
    act(() => { document.dispatchEvent(new CustomEvent(MAE_DELETE_SHAPE_EVENT)); });
    await waitFor(() => expect(lastIds()).toEqual(['b']));

    act(() => {
      document.dispatchEvent(new CustomEvent(MAE_UNDO_EVENT, { detail: { windowId: 'window' } }));
    });
    await waitFor(() => expect(lastIds()).toEqual(['a', 'b']));

    act(() => {
      document.dispatchEvent(new CustomEvent(MAE_REDO_EVENT, { detail: { windowId: 'window' } }));
    });
    await waitFor(() => expect(lastIds()).toEqual(['b']));
  });

  it('undoes with Ctrl+Z and the Undo button, and ignores other windows', async () => {
    const lastIds = renderInput();
    expect(screen.getByRole('button', { name: 'undo' })).toBeDisabled();

    act(() => { document.dispatchEvent(new CustomEvent(MAE_DELETE_SHAPE_EVENT)); });
    await waitFor(() => expect(lastIds()).toEqual(['b']));

    act(() => {
      document.dispatchEvent(new CustomEvent(MAE_UNDO_EVENT, { detail: { windowId: 'other' } }));
    });
    expect(lastIds()).toEqual(['b']);

    await userEvent.keyboard('{Control>}z{/Control}');
    await waitFor(() => expect(lastIds()).toEqual(['a', 'b']));

    await userEvent.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
    await waitFor(() => expect(lastIds()).toEqual(['b']));

    await userEvent.click(screen.getByRole('button', { name: 'undo' }));
    await waitFor(() => expect(lastIds()).toEqual(['a', 'b']));
    expect(screen.getByRole('button', { name: 'redo' })).toBeEnabled();
  });
});
