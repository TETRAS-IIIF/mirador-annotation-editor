/**
 * Undo/redo history of the shapes drawn in the annotation editor.
 * Immutable: every function returns a new history. Snapshots are JSON strings, so a
 * snapshot is a deep copy (shapes are sometimes mutated in place while dragged) and two
 * snapshots compare with ===.
 */

/** Most steps kept for undo */
export const HISTORY_LIMIT = 50;

/** Snapshot of a list of shapes */
const snapshot = (shapes) => JSON.stringify(shapes ?? []);

/** A new history whose current state is `shapes` */
export function createDrawingHistory(shapes = []) {
  return { future: [], past: [], present: snapshot(shapes) };
}

/** Record `shapes` as the new current state; a no-op when they did not change */
export function recordShapes(history, shapes) {
  const next = snapshot(shapes);
  if (next === history.present) return history;
  return {
    future: [],
    past: [...history.past, history.present].slice(-HISTORY_LIMIT),
    present: next,
  };
}

/** Whether there is a step to undo */
export const canUndo = (history) => history.past.length > 0;

/** Whether there is a step to redo */
export const canRedo = (history) => history.future.length > 0;

/** Step back: { history, shapes } with a fresh copy of the shapes, or null */
export function undoHistory(history) {
  if (!canUndo(history)) return null;
  const present = history.past[history.past.length - 1];
  return {
    history: {
      future: [history.present, ...history.future],
      past: history.past.slice(0, -1),
      present,
    },
    shapes: JSON.parse(present),
  };
}

/** Step forward: { history, shapes } with a fresh copy of the shapes, or null */
export function redoHistory(history) {
  if (!canRedo(history)) return null;
  const [present, ...future] = history.future;
  return {
    history: { future, past: [...history.past, history.present], present },
    shapes: JSON.parse(present),
  };
}

/** The shapes of the current state, as a fresh copy */
export const presentShapes = (history) => JSON.parse(history.present);
