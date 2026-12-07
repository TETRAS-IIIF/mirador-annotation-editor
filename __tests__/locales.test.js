import { en } from '../src/locales/locales_en';
import { fr } from '../src/locales/locales_fr';

/** The {{variables}} of a string */
const variables = (text) => [...text.matchAll(/{{\s*([\w.]+)\s*}}/g)].map((m) => m[1]).sort();

describe('locales', () => {
  it('has every English string in French, and the reverse', () => {
    expect(Object.keys(en).filter((key) => !(key in fr))).toEqual([]);
    expect(Object.keys(fr).filter((key) => !(key in en))).toEqual([]);
  });

  it('uses the same {{variables}} in both languages', () => {
    const differ = Object.keys(en).filter(
      (key) => key in fr && variables(en[key]).join() !== variables(fr[key]).join(),
    );
    expect(differ).toEqual([]);
  });

  it('uses the review words of Mirador Multi User', () => {
    // Glossary shared with Mirador Multi User: Accept, Reject, Edit, Draft, Suggested by AI.
    expect([en.accept, en.reject, en.edit, en.suggested_by_ai])
      .toEqual(['Accept', 'Reject', 'Edit', 'Suggested by AI']);
    expect([fr.accept, fr.reject, fr.edit, fr.suggested_by_ai, fr.save, fr.undo])
      .toEqual(['Accepter', 'Rejeter', 'Modifier', 'Suggestion de l’IA', 'Enregistrer', 'Annuler']);
    expect(fr.drafts_count_one).toBe('{{count}} brouillon');
  });
});
