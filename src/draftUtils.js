import { convertIIIFAnnoToMaeData } from './IIIFUtils';
import { annotationTitle } from './DeleteAnnotationDialog';
import creatorName from './creatorName';

/**
 * Draft annotations: suggestions waiting for review (e.g. written by an
 * assistant). They are recognized with the same declarative marker as the
 * Mirador viewer, read from `annotations.draftMarker` (or, as a fallback,
 * `annotation.draftMarker`):
 *
 *   { property: 'status', value: 'draft', modelProperty?, batchProperty? }
 *
 * `modelProperty` / `batchProperty` name the annotation fields shown in the
 * editor banner ("Suggested by <model>, batch #<batch>"). The W3C
 * `generator` is used when there is no model property.
 */
export function getDraftMarker(config) {
  return config?.annotations?.draftMarker ?? config?.annotation?.draftMarker ?? null;
}

/** True when the annotation matches the draft marker. */
export function isDraft(annotation, marker) {
  if (!annotation || !marker || !marker.property) return false;
  const actual = annotation[marker.property];
  const expected = marker.value === undefined ? true : marker.value;
  return Array.isArray(expected) ? expected.includes(actual) : actual === expected;
}

/** A copy of the annotation without its draft marker: what publishing saves. */
export function withoutDraftMarker(annotation, marker) {
  if (!annotation || !marker || !marker.property) return annotation;
  const copy = { ...annotation };
  delete copy[marker.property];
  return copy;
}

/**
 * A short plain-text excerpt naming the annotation (its title, else its first comment),
 * used in the labels of the draft buttons.
 */
export function draftExcerpt(annotation, language, maxLength = 40) {
  const bodies = Array.isArray(annotation?.body) ? annotation.body : [annotation?.body];
  const comment = bodies.find((item) => item?.type === 'TextualBody' && item.value
    && item.purpose !== 'tagging');
  const html = annotationTitle(annotation, language) ?? comment?.value ?? '';
  const text = new DOMParser().parseFromString(String(html), 'text/html')
    .body.textContent.replace(/\s+/g, ' ').trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text;
}

/** Model and batch shown in the editor banner. */
export function draftProvenance(annotation, marker) {
  const generator = annotation?.generator;
  const generatorName = typeof generator === 'string' ? generator : generator?.name;
  return {
    batch: marker?.batchProperty ? annotation?.[marker.batchProperty] ?? null : null,
    model: (marker?.modelProperty && annotation?.[marker.modelProperty]) || generatorName || null,
  };
}

/** Plain-words label of a draft: "Suggested by AI (<model>), not yet checked". */
export function draftLabel(t, annotation, marker) {
  const { model } = draftProvenance(annotation, marker);
  return model ? t('draft_badge_model', { model }) : t('draft_badge');
}

/**
 * Reviewer of a published annotation: the W3C content keeps who checked it
 * (`reviewedBy`, a name or an agent object, plus `lastReviewed`) when it was
 * accepted from a draft. Returns null when nobody is recorded.
 */
export function reviewInfo(annotation) {
  const reviewer = creatorName(annotation?.reviewedBy);
  if (!reviewer) return null;
  const generator = annotation?.generator;
  return {
    date: annotation.lastReviewed ?? null,
    fromAi: !!generator,
    model: creatorName(generator) || null,
    reviewer,
  };
}

/** "Suggested by AI (<model>) · Checked by <name>", or "Checked by <name>" alone. */
export function reviewLabel(t, annotation) {
  const review = reviewInfo(annotation);
  if (!review) return null;
  const checked = t('checked_by', { name: review.reviewer });
  if (!review.fromAi) return checked;
  const suggested = review.model ? t('suggested_by_ai_model', { model: review.model }) : t('suggested_by_ai');
  return `${suggested} · ${checked}`;
}

/**
 * Drafts written outside MAE have no maeData: build it (as for any IIIF
 * annotation) so they open in the regular editor instead of expert mode.
 */
export function prepareDraftForEditing(annotation, marker) {
  if (!isDraft(annotation, marker) || annotation.maeData) return annotation;
  return convertIIIFAnnoToMaeData(structuredClone(annotation));
}

/** All drafts of the given canvases, as [{ canvasId, annotation }]. */
export function draftsOnCanvases(canvases, annotationsOnCanvases, marker) {
  if (!marker) return [];
  const drafts = [];
  canvases.forEach((canvas) => {
    Object.values(annotationsOnCanvases?.[canvas.id] ?? {}).forEach((page) => {
      (page?.json?.items ?? []).forEach((annotation) => {
        if (isDraft(annotation, marker)) drafts.push({ annotation, canvasId: canvas.id });
      });
    });
  });
  return drafts;
}

/**
 * Publishes a draft through the storage adapter: `adapter.accept(id)` when
 * the adapter supports drafts, otherwise an update without the marker.
 * Resolves to the annotation page returned by the adapter.
 */
export function acceptDraft(adapter, annotation, marker) {
  if (typeof adapter.accept === 'function') return adapter.accept(annotation.id);
  return adapter.update(withoutDraftMarker(annotation, marker));
}

/** Publishes every draft of a canvas (`adapter.acceptAll` when available). */
export async function acceptAllDrafts(adapter, annotations, marker) {
  if (typeof adapter.acceptAll === 'function') return adapter.acceptAll();
  let page;
  // Sequential: adapters that rewrite whole pages must not race.
  // eslint-disable-next-line no-restricted-syntax
  for (const annotation of annotations) {
    // eslint-disable-next-line no-await-in-loop
    page = await acceptDraft(adapter, annotation, marker);
  }
  return page;
}

/** Deletes every draft of a canvas (`adapter.rejectAll` when available). */
export async function rejectAllDrafts(adapter, annotations) {
  if (typeof adapter.rejectAll === 'function') return adapter.rejectAll();
  let page;
  // eslint-disable-next-line no-restricted-syntax
  for (const annotation of annotations) {
    // eslint-disable-next-line no-await-in-loop
    page = await adapter.delete(annotation.id);
  }
  return page;
}
