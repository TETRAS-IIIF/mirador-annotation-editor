import { TEMPLATE } from './AnnotationFormUtils';

/** Whether an HTML or plain text value has visible text */
export function hasText(value) {
  if (typeof value !== 'string') return false;
  return value.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length > 0;
}

/** Whether one annotation body carries content: some text, or a resource (image, link) */
const bodyHasContent = (body) => !!body && (
  hasText(body.value) || (body.type !== 'TextualBody' && typeof body.id === 'string' && body.id !== '')
);

/** Templates whose content this check knows; other templates are never blocked */
const CHECKED_TEMPLATES = new Set([
  TEMPLATE.MULTIPLE_BODY_TYPE, TEMPLATE.TAGGING_TYPE, TEMPLATE.TEXT_TYPE,
]);

/**
 * Whether the annotation being edited has a target and some content, so the Enter key can save
 * it. The target is the drawn shapes, or the whole canvas when nothing is drawn: it is only
 * missing until the target section is set up. Content is the note's text, a tag, or a body.
 * Templates this check doesn't know (expert IIIF mode, external templates) always pass.
 */
export function isAnnotationComplete(annotationState) {
  const maeData = annotationState?.maeData;
  if (!maeData || !CHECKED_TEMPLATES.has(maeData.templateType)) return true;
  if (!maeData.target) return false;
  const bodies = [].concat(annotationState.body ?? []);
  return hasText(maeData.textBody?.value)
    || (Array.isArray(maeData.tags) && maeData.tags.length > 0)
    || bodies.some(bodyHasContent);
}
