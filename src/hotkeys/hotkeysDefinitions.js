import {
  addCompanionWindow,
  deselectAnnotation,
  getCompanionWindowsForContent,
  getSelectedAnnotationId,
  getVisibleCanvases,
  receiveAnnotation,
  removeCompanionWindow,
  selectAnnotation,
} from 'mirador';
import {
  MAE_DELETE_SHAPE_EVENT,
  MAE_DUPLICATE_SHAPE_EVENT,
  MAE_REDO_EVENT,
  MAE_SAVE_EVENT,
  MAE_SELECT_TOOL_EVENT,
  MAE_UNDO_EVENT,
} from './hotkeysEvents';
import { OVERLAY_TOOL, SHAPES_TOOL } from '../annotationForm/AnnotationFormOverlay/KonvaDrawing/KonvaUtils';

/** Return the open companion windows for a given window */
function getAnnotationCompanionWindows(state, windowId) {
  const cws = getCompanionWindowsForContent(state, {
    content: 'annotationCreation',
    windowId,
  });
  return Object.values(cws).filter((cw) => cw?.id);
}

/** Close every open companion window for a given window */
function closeAnnotationCompanionWindows(state, dispatch, windowId) {
  getAnnotationCompanionWindows(state, windowId).forEach((cw) => {
    dispatch(removeCompanionWindow(windowId, cw.id));
  });
}

/** The selected annotation's raw JSON, from the window's visible canvases */
function findAnnotation(state, windowId, annotationId) {
  return getVisibleCanvases(state, { windowId })
    .flatMap((canvas) => Object.values(state.annotations?.[canvas.id] ?? {}))
    .flatMap((page) => page?.json?.items ?? [])
    .find((item) => item.id === annotationId) ?? null;
}

/** Delete the currently selected shape - or, outside the edit form, the selected annotation
 * itself, once `confirmDelete` (HotkeysListener's dialog, issue #460) has been answered */
function deleteSelectedShape({
  state, dispatch, windowId, config, confirmDelete = (annotation, performDelete) => performDelete(),
}) {
  const companionWindows = getAnnotationCompanionWindows(state, windowId);

  if (companionWindows.length > 0) {
    // dispatch MAE_DELETE_SHAPE_EVENT so TargetSpatialInput can handle shape removal
    // If last shape is removed, TargetSpatialInput will dispatch MAE_ANNOTATION_EMPTY_EVENT
    // and AnnotationForm will be empty
    document.dispatchEvent(new CustomEvent(MAE_DELETE_SHAPE_EVENT));
    return true;
  }

  // No companion window, delete the whole annotation
  const annotationId = getSelectedAnnotationId(state, { windowId });
  if (!annotationId) return false;

  const storageAdapter = config?.annotation?.adapter;
  if (!storageAdapter) return false;

  confirmDelete(findAnnotation(state, windowId, annotationId), () => {
    const canvases = getVisibleCanvases(state, { windowId });
    canvases.forEach((canvas) => {
      const adapter = storageAdapter(canvas.id);
      adapter.delete(annotationId).then((annoPage) => {
        dispatch(receiveAnnotation(canvas.id, adapter.annotationPageId, annoPage));
      });
    });

    dispatch(deselectAnnotation(windowId));
  });
  return true;
}

/** Save the current annotation */
function saveSelectedAnnotation({ state, windowId }) {
  const companionWindows = getAnnotationCompanionWindows(state, windowId);
  if (companionWindows.length === 0) return false;

  // dispatch MAE_SAVE_EVENT so AnnotationFormFooter can handle annotation saving
  document.dispatchEvent(new CustomEvent(MAE_SAVE_EVENT));
  return true;
}

/** Create a new annotation by opening companion window */
function createAnnotation({ state, dispatch, windowId }) {
  const companionWindows = getAnnotationCompanionWindows(state, windowId);
  // Only create if no annotation companion window is already open
  if (companionWindows.length > 0) return false;

  dispatch(addCompanionWindow(windowId, { content: 'annotationCreation', position: 'right' }));
  return true;
}

/** Hotkey handler that picks a drawing tool in the open annotation editor */
const selectTool = (tool) => ({ state, windowId }) => {
  if (getAnnotationCompanionWindows(state, windowId).length === 0) return false;
  document.dispatchEvent(new CustomEvent(MAE_SELECT_TOOL_EVENT, { detail: { tool, windowId } }));
  return true;
};

/** Hotkey handler that sends an event to the open annotation editor of the window */
const sendToEditor = (eventName) => ({ state, windowId }) => {
  if (getAnnotationCompanionWindows(state, windowId).length === 0) return false;
  document.dispatchEvent(new CustomEvent(eventName, { detail: { windowId } }));
  return true;
};

/** Motivations of the canvas' own content, not annotations listed for the user */
const PAINTING = new Set(['painting', 'sc:painting']);

/** Ids of the annotations of a window's visible canvases, in the annotation list's order */
export function getAnnotationIdsOnVisibleCanvases(state, windowId) {
  return getVisibleCanvases(state, { windowId })
    .flatMap((canvas) => Object.values(state.annotations?.[canvas.id] ?? {}))
    .flatMap((page) => page?.json?.items ?? [])
    .filter((item) => item?.id && ![].concat(item.motivation ?? []).some((m) => PAINTING.has(m)))
    .map((item) => item.id);
}

/**
 * The id `step` places after `currentId` in `ids` (step -1: before), or null past either
 * end. Without a current id, next is the first and previous the last.
 */
export function adjacentAnnotationId(ids, currentId, step) {
  if (ids.length === 0) return null;
  const index = ids.indexOf(currentId);
  if (index === -1) return step > 0 ? ids[0] : ids[ids.length - 1];
  return ids[index + step] ?? null;
}

/** Hotkey handler selecting the next (step 1) or previous (step -1) annotation */
const goToAnnotation = (step) => ({ state, dispatch, windowId }) => {
  // The open editor would lose its changes: navigate once it is closed
  if (getAnnotationCompanionWindows(state, windowId).length > 0) return false;
  const id = adjacentAnnotationId(
    getAnnotationIdsOnVisibleCanvases(state, windowId),
    getSelectedAnnotationId(state, { windowId }),
    step,
  );
  if (!id) return false;
  dispatch(selectAnnotation(windowId, id));
  return true;
};

/** Escape handler: unselect anno / close companion window */
function escapeAction({ state, dispatch, windowId }) {
  const annotationId = getSelectedAnnotationId(state, { windowId });

  if (annotationId) {
    dispatch(deselectAnnotation(windowId));
    return true;
  }

  if (getAnnotationCompanionWindows(state, windowId).length === 0) return false;
  closeAnnotationCompanionWindows(state, dispatch, windowId);
  return true;
}

/**
 * Maps a keyboard event to an action
 * The action is only performed on the focused Mirador window
 * The handler receives the full Redux state and a dispatch
 * function so it can read any selector and fire any action
 *
 * {
 *   keys:        string[] keys that trigger the action, as shown to the user: a
 *                         KeyboardEvent.key value (letters in any case), optionally
 *                         prefixed with "Ctrl+" (Ctrl or Cmd) and "Shift+"
 *   description:          Human-readable description
 *   handler:     (ctx) => boolean   (false: not used, the key keeps its default action,
 *                         in the browser and in OpenSeadragon)
 *       ctx.state         current Redux state
 *       ctx.dispatch      Redux dispatch
 *       ctx.windowId      focused window ID
 *       ctx.config        Mirador config object
 * }
 */
const HOTKEY_ACTIONS = {
  create: {
    description: 'Create a new annotation',
    handler: createAnnotation,
    keys: ['a'],
  },
  delete: {
    description: 'Delete selected shape or annotation',
    handler: deleteSelectedShape,
    keys: ['Delete', 'Backspace'],
  },
  duplicate: {
    description: 'Duplicate the selected shape',
    handler: sendToEditor(MAE_DUPLICATE_SHAPE_EVENT),
    keys: ['Ctrl+D'],
  },
  escape: {
    description: 'Deselect annotation / close companion window',
    handler: escapeAction,
    keys: ['Escape'],
  },
  next: {
    description: 'Select the next annotation',
    handler: goToAnnotation(1),
    keys: ['J'],
  },
  previous: {
    description: 'Select the previous annotation',
    handler: goToAnnotation(-1),
    keys: ['K'],
  },
  redo: {
    description: 'Redo the last undone drawing change',
    handler: sendToEditor(MAE_REDO_EVENT),
    keys: ['Ctrl+Shift+Z', 'Ctrl+Y'],
  },
  save: {
    description: 'Save current annotation',
    handler: saveSelectedAnnotation,
    keys: ['Enter'],
  },
  toolCircle: {
    description: 'Draw a circle or an ellipse',
    handler: selectTool(SHAPES_TOOL.CIRCLE),
    keys: ['C'],
  },
  toolFreehand: {
    description: 'Draw freehand',
    handler: selectTool(SHAPES_TOOL.FREEHAND),
    keys: ['F'],
  },
  toolPolygon: {
    description: 'Draw a polygon',
    handler: selectTool(SHAPES_TOOL.POLYGON),
    keys: ['P'],
  },
  toolRectangle: {
    description: 'Draw a rectangle',
    handler: selectTool(SHAPES_TOOL.RECTANGLE),
    keys: ['R'],
  },
  toolSelect: {
    description: 'Select and move shapes',
    handler: selectTool(OVERLAY_TOOL.EDIT),
    keys: ['V'],
  },
  toolText: {
    description: 'Write text',
    handler: selectTool(OVERLAY_TOOL.TEXT),
    keys: ['T'],
  },
  undo: {
    description: 'Undo the last drawing change',
    handler: sendToEditor(MAE_UNDO_EVENT),
    keys: ['Ctrl+Z'],
  },
};

/**
 * Whether a keydown event matches a key spec of HOTKEY_ACTIONS ('a', 'Enter', 'Ctrl+Shift+Z').
 * Ctrl (or Cmd) must be pressed exactly when the spec asks for it, Alt never; Shift is only
 * checked for Ctrl combinations, so 'R' also matches Shift+R.
 */
export function matchesHotkey(event, spec) {
  const parts = spec.split('+');
  const key = parts.pop();
  const ctrl = parts.includes('Ctrl');
  const shift = parts.includes('Shift');
  if (!!(event.ctrlKey || event.metaKey) !== ctrl) return false;
  if (event.altKey) return false;
  if (ctrl && !!event.shiftKey !== shift) return false;
  if (key.length === 1) return event.key?.toLowerCase() === key.toLowerCase();
  return event.key === key;
}

/** The HOTKEY_ACTIONS entry a keydown event triggers, if any */
export function findHotkeyAction(event) {
  return Object.values(HOTKEY_ACTIONS)
    .find((h) => h.keys.some((spec) => matchesHotkey(event, spec)));
}

export default HOTKEY_ACTIONS;
