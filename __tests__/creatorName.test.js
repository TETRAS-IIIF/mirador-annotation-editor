import React from 'react';
import creatorName from '../src/creatorName';
import WhoAndWhenFormSection, { SECTION_MODE } from '../src/annotationForm/WhoAndWhenFormSection';
import { render, screen } from './test-utils';

describe('creatorName', () => {
  it('returns a string creator as is', () => {
    expect(creatorName('Alice')).toBe('Alice');
  });

  it('returns the name, then the nickname, then the id of an agent object', () => {
    expect(creatorName({ name: 'Alice', nickname: 'ali', type: 'Person' })).toBe('Alice');
    expect(creatorName({ id: 'https://example.org/alice', nickname: 'ali' })).toBe('ali');
    expect(creatorName({ id: 'https://example.org/alice' })).toBe('https://example.org/alice');
  });

  it('joins the names of an array of creators', () => {
    expect(creatorName(['Alice', { name: 'Bob', type: 'Person' }, {}])).toBe('Alice, Bob');
  });

  it('returns an empty string for anything else', () => {
    expect(creatorName(undefined)).toBe('');
    expect(creatorName(null)).toBe('');
    expect(creatorName(42)).toBe('');
    expect(creatorName({ type: 'Person' })).toBe('');
  });
});

describe('WhoAndWhenFormSection', () => {
  /** Fake translation: the key followed by the interpolated values. */
  const t = (key, values) => (values ? `${key}: ${Object.values(values).join(' | ')}` : key);

  it('shows the name of an object creator and last editor', () => {
    render(
      <WhoAndWhenFormSection
        creator={{ name: 'MMU assistant', type: 'Software' }}
        creationDate="2026-12-07"
        lastEditor={[{ name: 'Alice', type: 'Person' }]}
        lastSavedDate="2026-12-08"
        displayMode={SECTION_MODE}
        t={t}
      />,
    );
    expect(screen.getByText('createdByOn: 2026-12-07 | MMU assistant')).toBeInTheDocument();
    expect(screen.getByText('lastEditedByOn: Alice | 2026-12-08')).toBeInTheDocument();
    expect(screen.queryByText(/object Object/)).toBeNull();
  });
});
