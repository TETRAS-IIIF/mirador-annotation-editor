import React from 'react';
import PropTypes from 'prop-types';
import { Tooltip } from '@mui/material';
import ToggleButton from '@mui/material/ToggleButton';
import Typography from '@mui/material/Typography';
import HotkeyTooltip from '../../hotkeys/HotkeyTooltip';

/**
 * A drawing tool button: its icon with a short label under it, and a tooltip repeating the
 * label with the tool's key (when it has one). Must be rendered inside a ToggleButtonGroup.
 */
export default function ToolButton({
  action = undefined,
  ariaLabel = undefined,
  icon,
  label,
  onClick = undefined,
  value,
  ...rest
}) {
  return (
    <Tooltip title={action ? <HotkeyTooltip label={label} action={action} /> : label}>
      <ToggleButton
        aria-label={ariaLabel ?? label}
        onClick={onClick}
        value={value}
        sx={{ flexDirection: 'column', gap: 0.25, minWidth: 48 }}
        // eslint-disable-next-line react/jsx-props-no-spreading
        {...rest}
      >
        {icon}
        <Typography component="span" variant="caption" sx={{ fontSize: '0.65rem', lineHeight: 1, textTransform: 'none' }}>
          {label}
        </Typography>
      </ToggleButton>
    </Tooltip>
  );
}

ToolButton.propTypes = {
  // eslint-disable-next-line react/require-default-props -- defaulted in the signature
  action: PropTypes.string,
  // eslint-disable-next-line react/require-default-props -- defaulted in the signature
  ariaLabel: PropTypes.string,
  icon: PropTypes.node.isRequired,
  label: PropTypes.string.isRequired,
  // eslint-disable-next-line react/require-default-props -- defaulted in the signature
  onClick: PropTypes.func,
  value: PropTypes.string.isRequired,
};
