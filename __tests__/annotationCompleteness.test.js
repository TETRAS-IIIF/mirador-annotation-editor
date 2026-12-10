import React from 'react';
import userEvent from '@testing-library/user-event';
import { hasText, isAnnotationComplete } from '../src/annotationForm/annotationCompleteness';
import AnnotationFormFooter from '../src/annotationForm/templates/templateComponents/AnnotationFormFooter';
import HotkeysListener from '../src/hotkeys/HotkeysListener';
import { TEMPLATE } from '../src/annotationForm/AnnotationFormUtils';
import { render, screen } from './test-utils';

vi.mock('mirador', async (importOriginal) => ({
  ...(await importOriginal()),
  getConfig: () => ({ annotation: {} }),
  getFocusedWindowId: () => 'window',
}));

const target = { drawingState: { shapes: [] }, fullCanvaXYWH: '0,0,10,10' };

/** A note annotation state (MultipleBodyTemplate) */
const note = ({ text = '', tags = [], withTarget = true } = {}) => ({
  body: [],
  maeData: {
    tags,
    target: withTarget ? target : null,
    templateType: TEMPLATE.MULTIPLE_BODY_TYPE,
    textBody: { type: 'TextualBody', value: text },
  },
});

describe('isAnnotationComplete', () => {
  it('needs a target and some content', () => {
    expect(isAnnotationComplete(note({ text: '<p>Cairo</p>' }))).toBe(true);
    expect(isAnnotationComplete(note({ tags: [{ label: 'city' }] }))).toBe(true);
    expect(isAnnotationComplete(note())).toBe(false);
    expect(isAnnotationComplete(note({ text: '<p><br></p>' }))).toBe(false);
    expect(isAnnotationComplete(note({ text: 'Cairo', withTarget: false }))).toBe(false);
  });

  it('reads the single body of the text and tag templates', () => {
    /** A text-template state */
    const text = (value) => ({
      body: { id: 'uuid', type: 'TextualBody', value },
      maeData: { target, templateType: TEMPLATE.TEXT_TYPE },
    });
    expect(isAnnotationComplete(text('Cairo'))).toBe(true);
    expect(isAnnotationComplete(text(''))).toBe(false);
    expect(isAnnotationComplete({
      body: { type: 'Image', value: 'city' },
      maeData: { target, templateType: TEMPLATE.TAGGING_TYPE },
    })).toBe(true);
  });

  it('never blocks templates it does not know', () => {
    expect(isAnnotationComplete({ maeData: { templateType: TEMPLATE.IIIF_TYPE } })).toBe(true);
    expect(isAnnotationComplete({ maeData: { templateType: 'rating' } })).toBe(true);
    expect(isAnnotationComplete({ id: 'raw' })).toBe(true);
  });

  it('hasText ignores markup and blanks', () => {
    expect(hasText('<p>&nbsp; </p>')).toBe(false);
    expect(hasText('a')).toBe(true);
    expect(hasText(undefined)).toBe(false);
  });
});

describe('Enter in the editor', () => {
  /** Render the footer of an open editor with the Enter hotkey */
  const renderFooter = (annotationState) => {
    const saveAnnotation = vi.fn();
    const preloadedState = {
      companionWindows: { cw: { content: 'annotationCreation', id: 'cw' } },
      windows: { window: { companionWindowIds: ['cw'], id: 'window' } },
    };
    const { rerender } = render(
      <>
        <HotkeysListener />
        <AnnotationFormFooter
          annotationState={annotationState}
          closeFormCompanionWindow={vi.fn()}
          saveAnnotation={saveAnnotation}
          t={(k) => k}
        />
      </>,
      { preloadedState },
    );
    return { rerender, saveAnnotation };
  };

  it('saves a complete annotation', async () => {
    const { saveAnnotation } = renderFooter(note({ text: 'Cairo' }));
    await userEvent.keyboard('{Enter}');
    expect(saveAnnotation).toHaveBeenCalledTimes(1);
  });

  it('refuses an empty one and says why, while the Save button still saves', async () => {
    const { saveAnnotation } = renderFooter(note());
    await userEvent.keyboard('{Enter}');
    expect(saveAnnotation).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('enter_needs_content');

    await userEvent.click(screen.getByRole('button', { name: 'save' }));
    expect(saveAnnotation).toHaveBeenCalledTimes(1);
  });
});
