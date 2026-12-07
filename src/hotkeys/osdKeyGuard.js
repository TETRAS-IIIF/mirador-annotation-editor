/**
 * Keeps OpenSeadragon from also acting on a key MAE has used.
 *
 * With its canvas focused, OpenSeadragon handles keys itself (r rotates, f flips, a/w/s/d
 * pan, j/k change page...). It raises `canvas-key` before acting, so a handler can set
 * `preventDefaultAction`. The keydown then bubbles to the document, where HotkeysListener
 * must skip it: the event is remembered as handled.
 */

/** Keydown events MAE already handled from OpenSeadragon's `canvas-key` */
const handledEvents = new WeakSet();

/** Whether MAE already handled this keydown event */
export const isHandledByMae = (event) => !!event && handledEvents.has(event);

/**
 * Watch a viewer's keys: `tryHotkey(keyboardEvent, windowId)` runs MAE's hotkey for the key
 * and returns whether it was used. When it was, OpenSeadragon's own action is cancelled;
 * otherwise OpenSeadragon keeps the key (no editor open: r still rotates).
 * Returns a function removing the handler.
 */
export function guardViewerKeys(viewer, windowId, tryHotkey) {
  /** OpenSeadragon `canvas-key` handler */
  const onCanvasKey = (event) => {
    const keyEvent = event.originalEvent;
    if (event.preventDefaultAction || !keyEvent || handledEvents.has(keyEvent)) return;
    if (!tryHotkey(keyEvent, windowId)) return;
    handledEvents.add(keyEvent);
    // eslint-disable-next-line no-param-reassign
    event.preventDefaultAction = true;
  };
  viewer.addHandler('canvas-key', onCanvasKey);
  return () => viewer.removeHandler('canvas-key', onCanvasKey);
}
