import { saveAnnotationInStorageAdapter } from './annotationForm/AnnotationFormUtils';

/** Fields that belong to one stored annotation and must not be copied to its duplicate */
const OWN_FIELDS = ['id', 'creationDate', 'creator', 'lastEditor', 'lastSavedDate'];

/**
 * A copy of an annotation ready to be saved as a new one: same body, target and maeData,
 * without the id, author and dates of the original (the storage adapter sets new ones).
 */
export function copyAnnotationForDuplicate(annotation) {
  const copy = JSON.parse(JSON.stringify(annotation));
  OWN_FIELDS.forEach((field) => delete copy[field]);
  return copy;
}

/** Save a duplicate of `annotation` on `canvasId`, then refresh that canvas' annotations */
export default function duplicateAnnotation(
  annotation,
  canvasId,
  storageAdapter,
  receiveAnnotation,
) {
  return saveAnnotationInStorageAdapter(
    canvasId,
    storageAdapter(canvasId),
    receiveAnnotation,
    copyAnnotationForDuplicate(annotation),
  );
}
