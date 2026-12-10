import React from 'react';
import userEvent from '@testing-library/user-event';
import AnnotationNavigation from '../src/AnnotationNavigation';
import HotkeysListener from '../src/hotkeys/HotkeysListener';
import {
  adjacentAnnotationId, getAnnotationIdsOnVisibleCanvases,
} from '../src/hotkeys/hotkeysDefinitions';
import AnnotationFormFooter from '../src/annotationForm/templates/templateComponents/AnnotationFormFooter';
import AnnotationEditorContext from '../src/annotationForm/AnnotationEditorContext';
import { render, screen } from './test-utils';

const selected = { id: null };

vi.mock('mirador', async (importOriginal) => ({
  ...(await importOriginal()),
  getConfig: () => ({ annotation: {} }),
  getFocusedWindowId: () => 'window',
  getSelectedAnnotationId: () => selected.id,
  getVisibleCanvases: () => [{ id: 'canvas/1' }, { id: 'canvas/2' }],
  selectAnnotation: (windowId, annotationId) => ({ annotationId, type: 'TEST_SELECT', windowId }),
}));

const annotations = {
  'canvas/1': {
    'page/1': {
      json: {
        items: [
          { id: 'painting', motivation: 'painting' },
          { id: 'a', motivation: 'commenting' },
          { id: 'b', motivation: ['commenting'] },
        ],
      },
    },
  },
  'canvas/2': { 'page/2': { json: { items: [{ id: 'c', motivation: 'tagging' }] } } },
};

/** Redux state, with or without an open editor */
const state = (editorOpen = false) => ({
  annotations,
  companionWindows: editorOpen ? { cw: { content: 'annotationCreation', id: 'cw' } } : {},
  windows: { window: { companionWindowIds: editorOpen ? ['cw'] : [], id: 'window' } },
});

/** Render with a store recording the dispatched selections */
const renderWithSpy = (ui, editorOpen = false) => {
  const rendered = render(ui, { preloadedState: state(editorOpen) });
  const dispatched = vi.spyOn(rendered.store, 'dispatch');
  return { ...rendered, dispatched };
};

/** Annotation ids selected through the store */
const selections = (dispatched) => dispatched.mock.calls
  .map(([action]) => action)
  .filter((action) => action?.type === 'TEST_SELECT')
  .map((action) => action.annotationId);

beforeEach(() => { selected.id = null; });

describe('annotation order', () => {
  it('lists the annotations of the visible canvases, without painting ones', () => {
    expect(getAnnotationIdsOnVisibleCanvases(state(), 'window')).toEqual(['a', 'b', 'c']);
  });

  it('finds the next and previous ids, stopping at both ends', () => {
    const ids = ['a', 'b', 'c'];
    expect(adjacentAnnotationId(ids, 'a', 1)).toBe('b');
    expect(adjacentAnnotationId(ids, 'b', -1)).toBe('a');
    expect(adjacentAnnotationId(ids, 'c', 1)).toBeNull();
    expect(adjacentAnnotationId(ids, 'a', -1)).toBeNull();
    expect(adjacentAnnotationId(ids, null, 1)).toBe('a');
    expect(adjacentAnnotationId(ids, null, -1)).toBe('c');
    expect(adjacentAnnotationId([], null, 1)).toBeNull();
  });
});

describe('J / K keys', () => {
  it('select the next and previous annotation', async () => {
    const { dispatched } = renderWithSpy(<HotkeysListener />);
    selected.id = 'b';
    await userEvent.keyboard('j');
    await userEvent.keyboard('k');
    expect(selections(dispatched)).toEqual(['c', 'a']);
  });

  it('do nothing while an editor is open', async () => {
    const { dispatched } = renderWithSpy(<HotkeysListener />, true);
    await userEvent.keyboard('j');
    expect(selections(dispatched)).toEqual([]);
  });
});

describe('AnnotationNavigation', () => {
  it('selects with the Previous / Next buttons', async () => {
    selected.id = 'a';
    const { dispatched } = renderWithSpy(
      <AnnotationNavigation disabled={false} t={(k) => k} windowId="window" />,
    );
    expect(screen.getByRole('button', { name: 'previous_annotation' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'next_annotation' }));
    expect(selections(dispatched)).toEqual(['b']);
  });

  it('is disabled while an editor is open', () => {
    renderWithSpy(<AnnotationNavigation disabled t={(k) => k} windowId="window" />);
    expect(screen.getByRole('button', { name: 'next_annotation' })).toBeDisabled();
  });
});

describe('Save and create next', () => {
  it('asks for a new editor, then saves', async () => {
    const calls = [];
    const saveAnnotation = vi.fn(() => calls.push('save'));
    render(
      <AnnotationEditorContext.Provider value={{ requestCreateNext: () => calls.push('next') }}>
        <AnnotationFormFooter
          annotationState={{}}
          closeFormCompanionWindow={vi.fn()}
          saveAnnotation={saveAnnotation}
          t={(k) => k}
        />
      </AnnotationEditorContext.Provider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'save_and_create_next' }));
    expect(calls).toEqual(['next', 'save']);
  });

  it('is not offered outside the editor', () => {
    render(
      <AnnotationFormFooter
        annotationState={{}}
        closeFormCompanionWindow={vi.fn()}
        saveAnnotation={vi.fn()}
        t={(k) => k}
      />,
    );
    expect(screen.queryByRole('button', { name: 'save_and_create_next' })).toBeNull();
  });
});
