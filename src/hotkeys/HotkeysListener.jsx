import React, { useEffect, useRef, useState } from 'react';
import { useStore } from 'react-redux';
import { getFocusedWindowId, getConfig, OSDReferences } from 'mirador';
import { findHotkeyAction } from './hotkeysDefinitions';
import { isEditableTarget } from './hotkeysEvents';
import { guardViewerKeys, isHandledByMae } from './osdKeyGuard';
import DeleteAnnotationDialog, { annotationTitle } from '../DeleteAnnotationDialog';

// Track the active listeners so we can always clean up correctly, even if React
// unmounts/remounts due to error boundaries, or mounts one listener per window:
// only the last mounted one listens.
let activeCleanup = null;

/**
 * Registers a global keydown listener.
 * Uses the Redux store directly so the listener reads current state
 * without React re-renders.
 */
export default function HotkeysListener() {
  const store = useStore();
  // The annotation a Delete/Backspace is waiting to delete, until the dialog is answered.
  const [pendingDelete, setPendingDelete] = useState(null);
  // Read by the keydown handler, which is only registered once.
  const pendingDeleteRef = useRef(null);
  pendingDeleteRef.current = pendingDelete;

  useEffect(() => {
    // Remove any stale listener left from a previous mount
    // (e.g. after an error boundary re-creation)
    activeCleanup?.();

    /** Run the hotkey of a keydown for a window; whether it was used */
    const runHotkey = (e, windowId) => {
      // The confirmation dialog handles its own keys (Escape cancels it).
      if (pendingDeleteRef.current) return false;
      if (isEditableTarget(e.target)) return false;
      const match = findHotkeyAction(e);
      if (!match || !windowId) return false;

      const state = store.getState();
      const config = getConfig(state);
      if (config?.annotation?.readonly) return false;

      const handled = match.handler({
        config,
        confirmDelete: (annotation, performDelete) => setPendingDelete({
          performDelete,
          title: annotationTitle(annotation, config?.language),
        }),
        dispatch: store.dispatch,
        state,
        windowId,
      });
      if (handled === false) return false;
      e.preventDefault();
      return true;
    };

    /** Handler for keydown events */
    const handler = (e) => {
      // Already run from OpenSeadragon's canvas-key (see osdKeyGuard)
      if (isHandledByMae(e)) return;
      runHotkey(e, getFocusedWindowId(store.getState()));
    };

    // Keys typed with an OpenSeadragon canvas focused reach its own handler first: guard
    // every viewer, so a key MAE uses doesn't also rotate, flip or pan the image.
    const guarded = new Map();
    /** Guard the viewers not guarded yet */
    const guardViewers = () => {
      Object.keys(store.getState().windows ?? {}).forEach((windowId) => {
        const viewer = OSDReferences?.get(windowId)?.current;
        if (!viewer || typeof viewer.addHandler !== 'function' || guarded.has(viewer)) return;
        guarded.set(viewer, guardViewerKeys(viewer, windowId, runHotkey));
      });
    };
    guardViewers();
    // The canvas must have the focus to get keys: guard on focus, whenever a viewer appeared
    document.addEventListener('focusin', guardViewers);

    document.addEventListener('keydown', handler);
    /** Remove this mount's listeners */
    const cleanup = () => {
      document.removeEventListener('focusin', guardViewers);
      guarded.forEach((unguard) => unguard());
      guarded.clear();
      document.removeEventListener('keydown', handler);
      if (activeCleanup === cleanup) activeCleanup = null;
    };
    activeCleanup = cleanup;
    return cleanup;
  }, [store]);

  return (
    <DeleteAnnotationDialog
      onCancel={() => setPendingDelete(null)}
      onConfirm={() => {
        pendingDelete.performDelete();
        setPendingDelete(null);
      }}
      open={!!pendingDelete}
      title={pendingDelete?.title}
    />
  );
}
