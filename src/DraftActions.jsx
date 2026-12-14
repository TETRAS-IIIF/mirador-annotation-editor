import React, { useState } from 'react';
import PropTypes from 'prop-types';
import {
  Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  IconButton, Stack, Tooltip, Typography,
} from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import { useTranslation } from 'react-i18next';
import { acceptDraft, draftExcerpt, draftLabel } from './draftUtils';

/**
 * Badge and Accept / Reject icon buttons shown at the bottom of a draft, inside its
 * list item. The labels name the annotation, so screen readers know which one they act on.
 */
export function DraftItemActions({
  annotation, canvasId, language = undefined, marker, receiveAnnotation, storageAdapter,
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const excerpt = draftExcerpt(annotation, language);
  /** Tooltip text, plus the annotation excerpt for screen readers. */
  const label = (key, tooltipKey) => (excerpt ? t(key, { text: excerpt }) : t(tooltipKey));

  /** Runs an adapter call and pushes the returned page to Mirador. */
  const run = (action) => async (event) => {
    // The list item selects the annotation on click: the buttons must not.
    event.stopPropagation();
    setBusy(true);
    const adapter = storageAdapter(canvasId);
    try {
      const page = await action(adapter);
      receiveAnnotation(canvasId, adapter.annotationPageId, page);
    } catch (error) {
      console.error('Draft action failed', error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack
      direction="row"
      spacing={0.5}
      sx={{ alignItems: 'center', mt: 0.5 }}
      data-testid="draft-actions"
    >
      <Chip
        size="small"
        color="warning"
        variant="outlined"
        label={draftLabel(t, annotation, marker)}
        data-testid="draft-badge"
        // Long model names wrap instead of being cut off.
        sx={{ '& .MuiChip-label': { whiteSpace: 'normal' }, height: 'auto', minHeight: 24 }}
      />
      <span style={{ flexGrow: 1 }} />
      <Tooltip title={t('draft_accept_tooltip')}>
        <span>
          <IconButton
            size="small"
            color="success"
            disabled={busy}
            aria-label={label('draft_accept_label', 'draft_accept_tooltip')}
            onClick={run((adapter) => acceptDraft(adapter, annotation, marker))}
          >
            <CheckIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title={t('draft_reject_tooltip')}>
        <span>
          <IconButton
            size="small"
            color="error"
            disabled={busy}
            aria-label={label('draft_reject_label', 'draft_reject_tooltip')}
            onClick={run((adapter) => adapter.delete(annotation.id))}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
    </Stack>
  );
}

DraftItemActions.propTypes = {
  annotation: PropTypes.shape({ id: PropTypes.string }).isRequired,
  canvasId: PropTypes.string.isRequired,
  // eslint-disable-next-line react/require-default-props -- defaulted in the signature
  language: PropTypes.string,
  marker: PropTypes.shape({ property: PropTypes.string }).isRequired,
  receiveAnnotation: PropTypes.func.isRequired,
  storageAdapter: PropTypes.func.isRequired,
};

/**
 * Asks before a bulk action on drafts, stating how many annotations it affects.
 * `action` is 'accept' or 'reject'.
 */
export function DraftsBulkConfirmDialog({
  action, count, onCancel, onConfirm, open,
}) {
  const { t } = useTranslation();
  const reject = action === 'reject';
  return (
    <Dialog
      aria-describedby="drafts-bulk-dialog-content"
      aria-labelledby="drafts-bulk-dialog-title"
      fullWidth
      maxWidth="sm"
      onClose={onCancel}
      open={open}
    >
      <DialogTitle id="drafts-bulk-dialog-title">
        {t(reject ? 'reject_all_confirm_title' : 'accept_all_confirm_title', { count })}
      </DialogTitle>
      <DialogContent>
        <DialogContentText id="drafts-bulk-dialog-content" color="inherit">
          {t(reject ? 'reject_all_confirm_content' : 'accept_all_confirm_content', { count })}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        {/* Focused first, so a stray Enter/Space changes nothing. */}
        <Button autoFocus onClick={onCancel}>{t('cancel')}</Button>
        <Button
          color={reject ? 'error' : 'primary'}
          onClick={onConfirm}
          variant="contained"
        >
          {t(reject ? 'reject_all' : 'accept_all')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

DraftsBulkConfirmDialog.propTypes = {
  action: PropTypes.oneOf(['accept', 'reject']).isRequired,
  count: PropTypes.number.isRequired,
  onCancel: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
  open: PropTypes.bool.isRequired,
};

/**
 * "N drafts [Accept all] [Reject all]" under the annotation list. Both bulk buttons ask
 * for confirmation first.
 *
 * Sticky at the bottom of the companion window's scroll area, with an opaque background,
 * so it never covers list items. In a narrow window the buttons move to a second line
 * together instead of wrapping word by word.
 */
export function DraftsFooter({ count, onAcceptAll, onRejectAll }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  // The bulk action to confirm. Kept after closing, so the dialog text doesn't change while
  // it fades out.
  const [dialog, setDialog] = useState({ action: 'accept', open: false });
  if (count === 0) return null;

  /** Opens the confirmation for `action`. */
  const ask = (action) => () => setDialog({ action, open: true });
  /** Closes the confirmation. */
  const close = () => setDialog((previous) => ({ ...previous, open: false }));

  /** Runs the confirmed action, with the buttons disabled meanwhile. */
  const confirm = async () => {
    const action = dialog.action === 'reject' ? onRejectAll : onAcceptAll;
    close();
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };

  const noWrap = { flexShrink: 0, whiteSpace: 'nowrap' };

  return (
    <Stack
      direction="row"
      spacing={1}
      useFlexGap
      sx={{
        alignItems: 'center',
        bgcolor: 'background.paper',
        borderColor: 'divider',
        borderTop: 1,
        bottom: 0,
        flexWrap: 'wrap',
        position: 'sticky',
        px: 2,
        py: 1,
        zIndex: 1,
      }}
      data-testid="drafts-footer"
    >
      <Typography component="span" variant="body2" sx={{ ...noWrap, flexGrow: 1 }}>
        {t('drafts_count', { count })}
      </Typography>
      <Stack direction="row" spacing={1} sx={{ ...noWrap, ml: 'auto' }}>
        {/* Accept before Reject, as in every review view of Mirador Multi User */}
        <Button
          size="small"
          variant="contained"
          disabled={busy}
          onClick={ask('accept')}
          startIcon={<CheckIcon />}
          sx={noWrap}
        >
          {t('accept_all')}
        </Button>
        <Button
          size="small"
          color="inherit"
          disabled={busy}
          onClick={ask('reject')}
          startIcon={<CloseIcon />}
          sx={noWrap}
        >
          {t('reject_all')}
        </Button>
      </Stack>
      <DraftsBulkConfirmDialog
        action={dialog.action}
        count={count}
        onCancel={close}
        onConfirm={confirm}
        open={dialog.open}
      />
    </Stack>
  );
}

DraftsFooter.propTypes = {
  count: PropTypes.number.isRequired,
  onAcceptAll: PropTypes.func.isRequired,
  onRejectAll: PropTypes.func.isRequired,
};
