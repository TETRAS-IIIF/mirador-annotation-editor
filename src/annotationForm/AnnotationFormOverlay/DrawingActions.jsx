import React from 'react';
import PropTypes from 'prop-types';
import { Button, Stack, Tooltip } from '@mui/material';
import UndoIcon from '@mui/icons-material/Undo';
import RedoIcon from '@mui/icons-material/Redo';
import DuplicateIcon from '@mui/icons-material/ContentCopy';
import HotkeyTooltip from '../../hotkeys/HotkeyTooltip';

/** One labelled action button, with its key in the tooltip */
function ActionButton({
  action, disabled, icon, label, onClick,
}) {
  return (
    <Tooltip title={<HotkeyTooltip label={label} action={action} />}>
      {/* span: a disabled button fires no events, the tooltip needs a live wrapper */}
      <span>
        <Button disabled={disabled} onClick={onClick} size="small" startIcon={icon}>
          {label}
        </Button>
      </span>
    </Tooltip>
  );
}

ActionButton.propTypes = {
  action: PropTypes.string.isRequired,
  disabled: PropTypes.bool.isRequired,
  icon: PropTypes.node.isRequired,
  label: PropTypes.string.isRequired,
  onClick: PropTypes.func.isRequired,
};

/** Undo / redo / duplicate buttons for the drawing */
export default function DrawingActions({
  canDuplicate, canRedo, canUndo, onDuplicate, onRedo, onUndo, t,
}) {
  return (
    <Stack direction="row" flexWrap="wrap" data-testid="drawing-actions">
      <ActionButton action="undo" disabled={!canUndo} icon={<UndoIcon />} label={t('undo')} onClick={onUndo} />
      <ActionButton action="redo" disabled={!canRedo} icon={<RedoIcon />} label={t('redo')} onClick={onRedo} />
      <ActionButton action="duplicate" disabled={!canDuplicate} icon={<DuplicateIcon />} label={t('duplicate_shape')} onClick={onDuplicate} />
    </Stack>
  );
}

DrawingActions.propTypes = {
  canDuplicate: PropTypes.bool.isRequired,
  canRedo: PropTypes.bool.isRequired,
  canUndo: PropTypes.bool.isRequired,
  onDuplicate: PropTypes.func.isRequired,
  onRedo: PropTypes.func.isRequired,
  onUndo: PropTypes.func.isRequired,
  t: PropTypes.func.isRequired,
};
