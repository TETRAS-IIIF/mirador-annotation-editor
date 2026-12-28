import React from 'react';
import userEvent from '@testing-library/user-event';
import CanvasListItem from '../src/CanvasListItem';
import AnnotationActionsContext from '../src/AnnotationActionsContext';
import { copyAnnotationForDuplicate } from '../src/duplicateAnnotation';
import {
  DUPLICATE_OFFSET, duplicateShape,
} from '../src/annotationForm/AnnotationFormOverlay/KonvaDrawing/KonvaUtils';
import { TargetSpatialInput } from '../src/annotationForm/templates/templateComponents/TargetSpatialInput';
import HotkeysListener from '../src/hotkeys/HotkeysListener';
import { MAE_DUPLICATE_SHAPE_EVENT } from '../src/hotkeys/hotkeysEvents';
import {
  act, render, screen, waitFor,
} from './test-utils';

vi.mock('mirador', async (importOriginal) => ({
  ...(await importOriginal()),
  getFocusedWindowId: () => 'window',
}));

const annotation = {
  body: { type: 'TextualBody', value: 'Cairo' },
  creationDate: '01/01/2026',
  creator: { id: 'someone' },
  id: 'canv/1/annotation/1',
  lastEditor: { id: 'someone else' },
  lastSavedDate: '02/01/2026',
  maeData: { target: { drawingState: { shapes: [{ id: 's', x: 1 }] } }, templateType: 'text' },
  motivation: 'commenting',
  target: 'canv/1#xywh=0,0,10,10',
};

describe('duplicateShape', () => {
  it('copies the shape with a new id, moved so both stay visible', () => {
    const shape = {
      id: 'a', lines: [{ points: [0, 0, 1, 1] }], type: 'freehand', x: 5, y: 7,
    };
    const copy = duplicateShape(shape);
    expect(copy.id).not.toBe('a');
    expect(copy.x).toBe(5 + DUPLICATE_OFFSET);
    expect(copy.y).toBe(7 + DUPLICATE_OFFSET);
    expect(copy.lines).toEqual(shape.lines);
    expect(copy.lines).not.toBe(shape.lines);
  });

  it('moves shapes without a position', () => {
    expect(duplicateShape({ id: 'a', points: [0, 0] })).toMatchObject({
      x: DUPLICATE_OFFSET, y: DUPLICATE_OFFSET,
    });
  });
});

describe('copyAnnotationForDuplicate', () => {
  it('keeps the content and target, not the id, author and dates', () => {
    const copy = copyAnnotationForDuplicate(annotation);
    expect(copy).toEqual({
      body: annotation.body,
      maeData: annotation.maeData,
      motivation: 'commenting',
      target: annotation.target,
    });
    expect(copy.maeData).not.toBe(annotation.maeData);
  });
});

describe('Duplicate annotation in the list', () => {
  it('saves a copy as a new annotation of the same canvas', async () => {
    const adapter = {
      annotationPageId: 'page/1',
      create: vi.fn(async () => ({ items: [] })),
      getStorageAdapterUser: () => ({ id: 'me' }),
    };
    const receiveAnnotation = vi.fn();
    render(
      <AnnotationActionsContext.Provider
        value={{
          annotationsOnCanvases: { 'canv/1': { 'page/1': { json: { items: [annotation] } } } },
          canvases: [{ id: 'canv/1' }],
          receiveAnnotation,
          storageAdapter: () => adapter,
        }}
      >
        <CanvasListItem annotationid={annotation.id}><div>HelloWorld</div></CanvasListItem>
      </AnnotationActionsContext.Provider>,
    );

    await userEvent.hover(screen.getByText('HelloWorld').closest('li'));
    await userEvent.click(screen.getByRole('button', { name: 'duplicate_annotation' }));

    await waitFor(() => expect(adapter.create).toHaveBeenCalledTimes(1));
    const saved = adapter.create.mock.calls[0][0];
    expect(saved.id).toMatch(/^canv\/1\/annotation\//);
    expect(saved.id).not.toBe(annotation.id);
    expect(saved.creator).toEqual({ id: 'me' });
    expect(saved.body).toEqual(annotation.body);
    await waitFor(() => expect(receiveAnnotation).toHaveBeenCalledWith('canv/1', 'page/1', { items: [] }));
  });
});

const playerReferences = {
  getContainer: () => null,
  getOverlayGeometry: () => undefined,
  getScale: () => 1,
  media: { current: null },
};

describe('Duplicate shape in the editor', () => {
  it('adds a copy of the selected shape with Ctrl+D and the button', async () => {
    const setTargetDrawingState = vi.fn();
    render(
      <>
        <HotkeysListener />
        <TargetSpatialInput
          playerReferences={playerReferences}
          setTargetDrawingState={setTargetDrawingState}
          targetDrawingState={{
            shapes: [{
              id: 'a', type: 'rectangle', x: 1, y: 1,
            }],
          }}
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
    /** Shapes last sent to the form */
    const lastShapes = () => setTargetDrawingState.mock.calls.at(-1)?.[0].drawingState.shapes;

    await userEvent.keyboard('{Control>}d{/Control}');
    await waitFor(() => expect(lastShapes()).toHaveLength(2));
    expect(lastShapes()[1]).toMatchObject({ type: 'rectangle', x: 1 + DUPLICATE_OFFSET });

    // The copy is now selected: duplicating again copies the copy
    await userEvent.click(screen.getByRole('button', { name: 'duplicate_shape' }));
    await waitFor(() => expect(lastShapes()).toHaveLength(3));
    expect(lastShapes()[2].x).toBe(1 + 2 * DUPLICATE_OFFSET);

    act(() => {
      document.dispatchEvent(new CustomEvent(MAE_DUPLICATE_SHAPE_EVENT, { detail: { windowId: 'other' } }));
    });
    expect(lastShapes()).toHaveLength(3);
  });
});
