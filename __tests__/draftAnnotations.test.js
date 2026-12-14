import React from 'react';
import userEvent from '@testing-library/user-event';
import CanvasListItem from '../src/CanvasListItem';
import AnnotationActionsContext from '../src/AnnotationActionsContext';
import { DraftsFooter } from '../src/DraftActions';
import canvasAnnotationsPlugin from '../src/plugins/canvasAnnotationsPlugin';
import {
  acceptAllDrafts,
  acceptDraft,
  draftExcerpt,
  draftLabel,
  draftProvenance,
  draftsOnCanvases,
  getDraftMarker,
  isDraft,
  prepareDraftForEditing,
  rejectAllDrafts,
  reviewInfo,
  reviewLabel,
  withoutDraftMarker,
} from '../src/draftUtils';
import { en } from '../src/locales/locales_en';
import { i18n } from '../setupTest';
import {
  render, screen, waitFor, within,
} from './test-utils';

const marker = {
  batchProperty: 'x:batch',
  modelProperty: 'x:model',
  property: 'x:status',
  value: 'draft',
};

const draft = {
  body: [
    { purpose: 'describing', type: 'TextualBody', value: '<p>anno domini</p>' },
    { purpose: 'tagging', type: 'TextualBody', value: 'date' },
  ],
  id: 'anno/1',
  motivation: 'commenting',
  target: {
    selector: { type: 'FragmentSelector', value: 'xywh=10,20,30,40' },
    source: 'canv/1',
  },
  type: 'Annotation',
  'x:batch': 7,
  'x:model': 'claude-opus-5-5',
  'x:status': 'draft',
};

describe('draft utilities', () => {
  it('reads the marker from annotations or annotation config', () => {
    expect(getDraftMarker({ annotations: { draftMarker: marker } })).toBe(marker);
    expect(getDraftMarker({ annotation: { draftMarker: marker } })).toBe(marker);
    expect(getDraftMarker({})).toBeNull();
  });

  it('recognizes drafts only when a marker is configured', () => {
    expect(isDraft(draft, marker)).toBe(true);
    expect(isDraft({ ...draft, 'x:status': 'published' }, marker)).toBe(false);
    expect(isDraft(draft, null)).toBe(false);
    expect(isDraft({ isDraft: true }, { property: 'isDraft' })).toBe(true);
  });

  it('removes the marker to publish', () => {
    const published = withoutDraftMarker(draft, marker);
    expect(published['x:status']).toBeUndefined();
    expect(draft['x:status']).toBe('draft');
  });

  it('gives model and batch for the banner, falling back to the W3C generator', () => {
    expect(draftProvenance(draft, marker)).toEqual({ batch: 7, model: 'claude-opus-5-5' });
    expect(draftProvenance({ generator: { name: 'tool' } }, { property: 'p' }))
      .toEqual({ batch: null, model: 'tool' });
  });

  it('builds maeData so a draft opens in the regular editor', () => {
    const prepared = prepareDraftForEditing(draft, marker);
    expect(prepared).not.toBe(draft);
    expect(prepared.maeData.templateType).toBe('multiple_body');
    expect(JSON.parse(prepared.maeData.target.drawingState).shapes[0])
      .toMatchObject({ height: 40, width: 30, x: 10, y: 20 });
    expect(draft.maeData).toBeUndefined();
    const notDraft = { id: 'x' };
    expect(prepareDraftForEditing(notDraft, marker)).toBe(notDraft);
  });

  it('names the annotation with a short plain-text excerpt', () => {
    expect(draftExcerpt(draft)).toBe('anno domini');
    expect(draftExcerpt({
      body: [
        { purpose: 'identifying', type: 'TextualBody', value: 'Title' },
        { purpose: 'describing', type: 'TextualBody', value: '<p>text</p>' },
      ],
    })).toBe('Title');
    expect(draftExcerpt({ body: { type: 'TextualBody', value: `<p>${'word '.repeat(20)}</p>` } }))
      .toBe(`${'word '.repeat(8).trim()}…`);
    expect(draftExcerpt({ body: [{ purpose: 'tagging', type: 'TextualBody', value: 'tag' }] }))
      .toBe('');
  });

  it('lists the drafts of visible canvases', () => {
    const annotationsOnCanvases = {
      'canv/1': { p1: { json: { items: [draft, { id: 'pub' }] } } },
      'canv/2': { p2: { json: { items: [{ ...draft, id: 'anno/2' }] } } },
    };
    expect(draftsOnCanvases([{ id: 'canv/1' }, { id: 'canv/2' }], annotationsOnCanvases, marker)
      .map((d) => [d.canvasId, d.annotation.id]))
      .toEqual([['canv/1', 'anno/1'], ['canv/2', 'anno/2']]);
  });

  it('accepts through adapter.accept, or saves without the marker', async () => {
    const withAccept = { accept: vi.fn(async () => 'page'), update: vi.fn() };
    await expect(acceptDraft(withAccept, draft, marker)).resolves.toBe('page');
    expect(withAccept.accept).toHaveBeenCalledWith('anno/1');
    expect(withAccept.update).not.toHaveBeenCalled();

    const plain = { update: vi.fn(async () => 'page2') };
    await acceptDraft(plain, draft, marker);
    expect(plain.update.mock.calls[0][0]['x:status']).toBeUndefined();
  });

  it('bulk actions use acceptAll/rejectAll when the adapter has them', async () => {
    const bulk = { acceptAll: vi.fn(async () => 'a'), rejectAll: vi.fn(async () => 'r') };
    await expect(acceptAllDrafts(bulk, [draft], marker)).resolves.toBe('a');
    await expect(rejectAllDrafts(bulk, [draft])).resolves.toBe('r');

    const plain = { delete: vi.fn(async () => 'd'), update: vi.fn(async () => 'u') };
    await acceptAllDrafts(plain, [draft, { ...draft, id: 'anno/2' }], marker);
    expect(plain.update).toHaveBeenCalledTimes(2);
    await rejectAllDrafts(plain, [draft]);
    expect(plain.delete).toHaveBeenCalledWith('anno/1');
  });
});

describe('AI wording', () => {
  beforeAll(() => i18n.addResourceBundle('en', 'translation', en, true, true));
  afterAll(() => i18n.removeResourceBundle('en', 'translation'));
  /** The real i18n translation function. */
  const t = (...args) => i18n.t(...args);

  it('labels a draft as an unchecked AI suggestion, with the model when known', () => {
    expect(draftLabel(t, draft, marker)).toBe('Suggested by AI (claude-opus-5-5), not yet checked');
    expect(draftLabel(t, { 'x:status': 'draft' }, marker)).toBe('Suggested by AI, not yet checked');
    expect(draftLabel(t, { generator: { name: 'tool' } }, { property: 'p' }))
      .toBe('Suggested by AI (tool), not yet checked');
  });

  it('names the reviewer of a published AI annotation', () => {
    const published = {
      generator: { name: 'claude-opus-5-5', type: 'Software' },
      id: 'anno/9',
      lastReviewed: '2026-12-01T10:00:00Z',
      reviewedBy: { name: 'Ana', type: 'Person' },
    };
    expect(reviewInfo(published)).toEqual({
      date: '2026-12-01T10:00:00Z', fromAi: true, model: 'claude-opus-5-5', reviewer: 'Ana',
    });
    expect(reviewLabel(t, published)).toBe('Suggested by AI (claude-opus-5-5) · Checked by Ana');
    expect(reviewLabel(t, { generator: 'x', reviewedBy: 'Bo' })).toBe('Suggested by AI (x) · Checked by Bo');
    expect(reviewLabel(t, { generator: {}, reviewedBy: { name: 'Bo' } })).toBe('Suggested by AI · Checked by Bo');
    expect(reviewLabel(t, { reviewedBy: { name: 'Bo' } })).toBe('Checked by Bo');
    expect(reviewLabel(t, { generator: 'x' })).toBeNull();
    expect(reviewLabel(t, { reviewedBy: {} })).toBeNull();
  });
});

describe('draft actions in the annotation list', () => {
  const receiveAnnotation = vi.fn();
  let adapter;

  /** Renders a list item for anno/1 on canv/1. */
  const renderItem = (item = draft, config = { annotation: {}, annotations: { draftMarker: marker } }) => {
    adapter = {
      accept: vi.fn(async () => 'pageAfterAccept'),
      annotationPageId: 'canv/1/annotationPage',
      delete: vi.fn(async () => 'pageAfterDelete'),
    };
    return render(
      <AnnotationActionsContext.Provider
        value={{
          annotationsOnCanvases: { 'canv/1': { p: { json: { items: [item] } } } },
          canvases: [{ id: 'canv/1' }],
          config,
          receiveAnnotation,
          storageAdapter: () => adapter,
        }}
      >
        <CanvasListItem annotationid="anno/1">
          <div>HelloWorld</div>
        </CanvasListItem>
      </AnnotationActionsContext.Provider>,
    );
  };

  beforeEach(() => receiveAnnotation.mockClear());

  it('shows a badge and Accept / Reject on drafts, without hovering', () => {
    renderItem();
    expect(screen.getByTestId('draft-actions')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'draft_accept_label' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'draft_reject_label' })).toBeInTheDocument();
  });

  it('puts the actions inside the draft\'s own list item, after its content', () => {
    renderItem();
    const item = screen.getByText('HelloWorld').closest('li');
    const actions = within(item).getByTestId('draft-actions');
    const position = screen.getByText('HelloWorld').compareDocumentPosition(actions);
    // eslint-disable-next-line no-bitwise
    expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(item.style.borderLeft).toMatch(/solid/);
  });

  it('leaves published annotations unstyled', () => {
    renderItem({ ...draft, 'x:status': 'published' });
    const item = screen.getByText('HelloWorld').closest('li');
    expect(item.style.borderLeft).toBe('');
  });

  it('does not select the annotation when a draft button is clicked', async () => {
    const onClick = vi.fn();
    adapter = undefined;
    render(
      <AnnotationActionsContext.Provider
        value={{
          annotationsOnCanvases: { 'canv/1': { p: { json: { items: [draft] } } } },
          canvases: [{ id: 'canv/1' }],
          config: { annotation: {}, annotations: { draftMarker: marker } },
          receiveAnnotation,
          storageAdapter: () => ({ annotationPageId: 'p', delete: vi.fn(async () => 'page') }),
        }}
      >
        <CanvasListItem annotationid="anno/1" onClick={onClick}>
          <div>HelloWorld</div>
        </CanvasListItem>
      </AnnotationActionsContext.Provider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'draft_reject_label' }));
    await waitFor(() => expect(receiveAnnotation).toHaveBeenCalled());
    expect(onClick).not.toHaveBeenCalled();
  });

  it('shows nothing for published annotations or without a marker', () => {
    renderItem({ ...draft, 'x:status': 'published' });
    expect(screen.queryByTestId('draft-actions')).toBeNull();
  });

  it('shows nothing when no marker is configured', () => {
    renderItem(draft, { annotation: {} });
    expect(screen.queryByTestId('draft-actions')).toBeNull();
  });

  it('accepts through the adapter and refreshes the canvas page', async () => {
    renderItem();
    await userEvent.click(screen.getByRole('button', { name: 'draft_accept_label' }));
    await waitFor(() => expect(receiveAnnotation)
      .toHaveBeenCalledWith('canv/1', 'canv/1/annotationPage', 'pageAfterAccept'));
    expect(adapter.accept).toHaveBeenCalledWith('anno/1');
  });

  it('rejects by deleting the draft', async () => {
    renderItem();
    await userEvent.click(screen.getByRole('button', { name: 'draft_reject_label' }));
    await waitFor(() => expect(receiveAnnotation)
      .toHaveBeenCalledWith('canv/1', 'canv/1/annotationPage', 'pageAfterDelete'));
    expect(adapter.delete).toHaveBeenCalledWith('anno/1');
  });

  describe('with English strings', () => {
    beforeAll(() => i18n.addResourceBundle('en', 'translation', en, true, true));
    afterAll(() => i18n.removeResourceBundle('en', 'translation'));

    it('labels each button with its own annotation and acts on that one', async () => {
      const second = {
        ...draft,
        body: [{ purpose: 'describing', type: 'TextualBody', value: '<p>second draft</p>' }],
        id: 'anno/2',
      };
      adapter = {
        accept: vi.fn(async () => 'pageAfterAccept'),
        annotationPageId: 'canv/1/annotationPage',
        delete: vi.fn(async () => 'pageAfterDelete'),
      };
      const context = {
        annotationsOnCanvases: { 'canv/1': { p: { json: { items: [draft, second] } } } },
        canvases: [{ id: 'canv/1' }],
        config: { annotation: {}, annotations: { draftMarker: marker } },
        receiveAnnotation,
        storageAdapter: () => adapter,
      };
      render(
        <AnnotationActionsContext.Provider value={context}>
          <CanvasListItem annotationid="anno/1"><div>first</div></CanvasListItem>
          <CanvasListItem annotationid="anno/2"><div>second</div></CanvasListItem>
        </AnnotationActionsContext.Provider>,
      );
      expect(screen.getByRole('button', { name: 'Accept (publish): anno domini' }))
        .toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reject (delete): anno domini' }))
        .toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Accept (publish): second draft' }));
      await waitFor(() => expect(adapter.accept).toHaveBeenCalledWith('anno/2'));
      await userEvent.click(screen.getByRole('button', { name: 'Reject (delete): anno domini' }));
      await waitFor(() => expect(adapter.delete).toHaveBeenCalledWith('anno/1'));
      expect(adapter.accept).toHaveBeenCalledTimes(1);
      expect(adapter.delete).toHaveBeenCalledTimes(1);
    });
  });

  describe('labels, with English strings', () => {
    beforeAll(() => i18n.addResourceBundle('en', 'translation', en, true, true));
    afterAll(() => i18n.removeResourceBundle('en', 'translation'));

    it('says a draft was suggested by AI and is not yet checked', () => {
      renderItem();
      expect(screen.getByTestId('draft-badge'))
        .toHaveTextContent('Suggested by AI (claude-opus-5-5), not yet checked');
      expect(screen.queryByTestId('annotation-review')).toBeNull();
    });

    it('says who checked a published AI annotation', () => {
      const published = {
        ...withoutDraftMarker(draft, marker),
        generator: { name: 'claude-opus-5-5', type: 'Software' },
        lastReviewed: '2026-12-01T10:00:00Z',
        reviewedBy: { name: 'Ana Reviewer', type: 'Person' },
      };
      renderItem(published);
      expect(screen.queryByTestId('draft-actions')).toBeNull();
      const item = screen.getByText('HelloWorld').closest('li');
      expect(within(item).getByTestId('annotation-review'))
        .toHaveTextContent('Suggested by AI (claude-opus-5-5) · Checked by Ana Reviewer');
    });

    it('says nothing about review for an ordinary annotation', () => {
      renderItem(withoutDraftMarker(draft, marker));
      expect(screen.queryByTestId('annotation-review')).toBeNull();
    });
  });

  it('lets drafts be edited from the hover toolbar', async () => {
    renderItem();
    await userEvent.hover(screen.getByText('HelloWorld').closest('li')); // eslint-disable-line testing-library/no-node-access
    expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
  });
});

describe('DraftsFooter', () => {
  it('is hidden without drafts', () => {
    render(<DraftsFooter count={0} onAcceptAll={vi.fn()} onRejectAll={vi.fn()} />);
    expect(screen.queryByTestId('drafts-footer')).toBeNull();
  });

  it('shows the count and runs bulk actions once confirmed', async () => {
    const onAcceptAll = vi.fn(async () => undefined);
    const onRejectAll = vi.fn(async () => undefined);
    render(<DraftsFooter count={2} onAcceptAll={onAcceptAll} onRejectAll={onRejectAll} />);
    // Tests render i18n keys as-is: the count goes through t('drafts_count', { count }).
    expect(screen.getByTestId('drafts-footer')).toHaveTextContent('drafts_count');
    await userEvent.click(screen.getByRole('button', { name: /accept.all/i }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /accept.all/i }));
    await waitFor(() => expect(onAcceptAll).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await userEvent.click(screen.getByRole('button', { name: /reject.all/i }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /reject.all/i }));
    await waitFor(() => expect(onRejectAll).toHaveBeenCalledTimes(1));
    expect(onAcceptAll).toHaveBeenCalledTimes(1);
  });

  describe('confirmation, with English strings', () => {
    beforeAll(() => i18n.addResourceBundle('en', 'translation', en, true, true));
    afterAll(() => i18n.removeResourceBundle('en', 'translation'));

    it('asks before rejecting all, stating the count, and does nothing on Cancel', async () => {
      const onRejectAll = vi.fn(async () => undefined);
      render(<DraftsFooter count={3} onAcceptAll={vi.fn()} onRejectAll={onRejectAll} />);
      await userEvent.click(screen.getByRole('button', { name: 'Reject all' }));
      const dialog = screen.getByRole('dialog', { name: 'Reject all 3 drafts?' });
      expect(dialog).toHaveTextContent('They will all be deleted for good');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(onRejectAll).not.toHaveBeenCalled();

      await userEvent.click(screen.getByRole('button', { name: 'Reject all' }));
      await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reject all' }));
      await waitFor(() => expect(onRejectAll).toHaveBeenCalledTimes(1));
    });

    it('asks before accepting all, stating the count', async () => {
      const onAcceptAll = vi.fn(async () => undefined);
      render(<DraftsFooter count={1} onAcceptAll={onAcceptAll} onRejectAll={vi.fn()} />);
      await userEvent.click(screen.getByRole('button', { name: 'Accept all' }));
      const dialog = screen.getByRole('dialog', { name: 'Accept 1 draft?' });
      expect(dialog).toHaveTextContent('It will be published as it is');
      expect(onAcceptAll).not.toHaveBeenCalled();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Accept all' }));
      await waitFor(() => expect(onAcceptAll).toHaveBeenCalledTimes(1));
    });

    it('closes without acting on Escape', async () => {
      const onRejectAll = vi.fn();
      render(<DraftsFooter count={2} onAcceptAll={vi.fn()} onRejectAll={onRejectAll} />);
      await userEvent.click(screen.getByRole('button', { name: 'Reject all' }));
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(onRejectAll).not.toHaveBeenCalled();
    });
  });

  it('stays readable and opaque at the bottom of the scroll area', () => {
    render(<DraftsFooter count={9} onAcceptAll={vi.fn()} onRejectAll={vi.fn()} />);
    const footer = screen.getByTestId('drafts-footer');
    const style = getComputedStyle(footer);
    expect(style.position).toBe('sticky');
    expect(style.bottom).toBe('0px');
    expect(style.flexWrap).toBe('wrap');
    expect(style.backgroundColor).not.toBe('');
    expect(getComputedStyle(within(footer).getByText('drafts_count')).whiteSpace).toBe('nowrap');
    within(footer).getAllByRole('button').forEach((button) => {
      expect(getComputedStyle(button).whiteSpace).toBe('nowrap');
    });
  });
});

describe('drafts footer in the annotation list', () => {
  const Wrapper = canvasAnnotationsPlugin.component;
  const annotationsOnCanvases = {
    'canv/1': { 'page/1': { json: { items: [draft] } } },
    'canv/2': { 'page/2': { json: { items: [{ ...draft, id: 'anno/2', target: 'canv/2' }] } } },
  };
  const canvases = [{ id: 'canv/1' }, { id: 'canv/2' }];

  /** Renders the wrapper around a fake CanvasAnnotations for one canvas. */
  const renderWrapper = (index, totalSize) => render(
    <Wrapper
      addCompanionWindow={vi.fn()}
      annotationEditCompanionWindowIsOpened
      annotationsOnCanvases={annotationsOnCanvases}
      canvases={canvases}
      config={{ annotation: { adapter: vi.fn(), draftMarker: marker } }}
      deselectAnnotation={vi.fn()}
      highlightAllAnnotations
      receiveAnnotation={vi.fn()}
      switchToSingleCanvasView={vi.fn()}
      t={(key) => key}
      TargetComponent={() => <ul data-testid="list"><li>item</li></ul>}
      targetProps={{ index, totalSize, windowId: 'w1' }}
      updateWindow={vi.fn()}
      windowViewType="book"
    />,
  );

  it('puts the footer after the list, not inside a fixed-height box around it', () => {
    renderWrapper(0, 1);
    const footer = screen.getByTestId('drafts-footer');
    const listBox = screen.getByTestId('list').parentElement;
    expect(listBox.contains(footer)).toBe(false);
    expect(listBox.style.height).toBe('');
    // eslint-disable-next-line no-bitwise
    expect(listBox.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(footer).toHaveTextContent('drafts_count');
  });

  it('shows one footer for all visible canvases, under the last one', () => {
    renderWrapper(0, 2);
    expect(screen.queryByTestId('drafts-footer')).toBeNull();
    renderWrapper(1, 2);
    expect(screen.getAllByTestId('drafts-footer')).toHaveLength(1);
  });
});
