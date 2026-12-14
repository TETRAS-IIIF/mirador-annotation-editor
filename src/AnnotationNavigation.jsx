import React from 'react';
import PropTypes from 'prop-types';
import { useSelector, useStore } from 'react-redux';
import { getSelectedAnnotationId } from 'mirador';
import { Button, Stack, Tooltip } from '@mui/material';
import NextIcon from '@mui/icons-material/NavigateNext';
import PreviousIcon from '@mui/icons-material/NavigateBefore';
import HOTKEY_ACTIONS, {
  adjacentAnnotationId, getAnnotationIdsOnVisibleCanvases,
} from './hotkeys/hotkeysDefinitions';
import HotkeyTooltip from './hotkeys/HotkeyTooltip';

/** Same ids in the same order */
const sameIds = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);

/** Previous / Next buttons under the annotation list, also on the K / J keys */
export default function AnnotationNavigation({ disabled, t, windowId }) {
  const store = useStore();
  // Guarded: the window can be missing from the state for a moment while it closes
  const ids = useSelector(
    (state) => (state.windows?.[windowId]
      ? getAnnotationIdsOnVisibleCanvases(state, windowId)
      : []),
    sameIds,
  );
  const selectedId = useSelector((state) => (
    state.windows?.[windowId] ? getSelectedAnnotationId(state, { windowId }) : null));
  if (ids.length < 2) return null;

  /** Run the hotkey action, so buttons and keys behave the same */
  const go = (action) => () => HOTKEY_ACTIONS[action].handler({
    dispatch: store.dispatch, state: store.getState(), windowId,
  });

  const buttons = [
    {
      action: 'previous', Icon: PreviousIcon, label: t('previous_annotation'), step: -1,
    },
    {
      action: 'next', Icon: NextIcon, label: t('next_annotation'), step: 1,
    },
  ];
  return (
    <Stack direction="row" justifyContent="space-between" sx={{ px: 1 }} data-testid="annotation-navigation">
      {buttons.map(({
        action, Icon, label, step,
      }) => (
        <Tooltip key={action} title={<HotkeyTooltip label={label} action={action} />}>
          <span>
            <Button
              disabled={disabled || !adjacentAnnotationId(ids, selectedId, step)}
              onClick={go(action)}
              size="small"
              startIcon={step < 0 ? <Icon /> : undefined}
              endIcon={step > 0 ? <Icon /> : undefined}
            >
              {label}
            </Button>
          </span>
        </Tooltip>
      ))}
    </Stack>
  );
}

AnnotationNavigation.propTypes = {
  disabled: PropTypes.bool.isRequired,
  t: PropTypes.func.isRequired,
  windowId: PropTypes.string.isRequired,
};
