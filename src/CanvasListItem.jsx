import React, {
  forwardRef, useContext, useMemo, useState,
} from 'react';
import PropTypes from 'prop-types';
import DeleteIcon from '@mui/icons-material/DeleteForever';
import EditIcon from '@mui/icons-material/Edit';
import DuplicateIcon from '@mui/icons-material/ContentCopy';
import ToggleButton from '@mui/material/ToggleButton';
import SettingsIcon from '@mui/icons-material/Settings';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import flatten from 'lodash/flatten';
import { Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useTranslation } from 'react-i18next';
import InfoIcon from '@mui/icons-material/Info';
import AnnotationActionsContext from './AnnotationActionsContext';
import DeleteAnnotationDialog, { annotationTitle } from './DeleteAnnotationDialog';
import creatorName from './creatorName';
import WhoAndWhenFormSection, { TOOLTIP_MODE } from './annotationForm/WhoAndWhenFormSection';
import HotkeyTooltip from "./hotkeys/HotkeyTooltip";
import { getDraftMarker, isDraft, reviewLabel } from './draftUtils';
import { DraftItemActions } from './DraftActions';
import duplicateAnnotation from './duplicateAnnotation';

/**
 * A draft's list item: a left border and a light tint in the draft color, drawn over the
 * hover / selected background, so the item and its Accept / Reject read as one block.
 */
const draftItemStyle = (theme, style) => {
  const tint = alpha(theme.palette.warning.main, 0.08);
  return {
    ...style,
    backgroundImage: `linear-gradient(${tint}, ${tint})`,
    borderLeft: `4px solid ${theme.palette.warning.main}`,
  };
};

// TODO missing TRAD
const CanvasListItem = forwardRef((props, ref) => {
  const theme = useTheme();
  const [isHovering, setIsHovering] = useState(false);
  // Delete asks first, like the Delete/Backspace hotkey does.
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const context = useContext(AnnotationActionsContext);

  const [annotationData, annotationCanvasId] = useMemo(() => {
    const { annotationid } = props;
    const {
      canvases,
      annotationsOnCanvases,
    } = context;
    let annotation;
    let canvasId;
    canvases.some((canvas) => {
      if (annotationsOnCanvases[canvas.id]) {
        Object.entries(annotationsOnCanvases[canvas.id])
          .forEach(([key, value]) => {
            if (!annotation && value.json && value.json.items) {
              annotation = value.json.items.find((anno) => anno.id === annotationid);
              if (annotation) {
                canvasId = canvas.id;
              }
            }
          });
      }
      return (annotation);
    });
    return [annotation, canvasId];
    // include context deps to avoid stale reads when style-only changes are present
  }, [props.annotationid, context.canvases, context.annotationsOnCanvases]);

  const draftMarker = getDraftMarker(context.config);
  const draft = isDraft(annotationData, draftMarker);

  /**
     * Handle deletion of annotation.
     * @function
     * @name handleDelete
     * @returns {void}
     */
  const handleDelete = () => {
    const {
      canvases,
      receiveAnnotation,
      storageAdapter,
    } = context;
    const { annotationid } = props;
    canvases.forEach((canvas) => {
      const adapter = storageAdapter(canvas.id);
      adapter.delete(annotationid)
        .then((annoPage) => {
          receiveAnnotation(canvas.id, adapter.annotationPageId, annoPage);
        });
    });
  };
  /** Save a copy of the annotation as a new annotation on the same canvas */
  const handleDuplicate = () => {
    if (!annotationData || !annotationCanvasId) return;
    duplicateAnnotation(
      annotationData,
      annotationCanvasId,
      context.storageAdapter,
      context.receiveAnnotation,
    );
  };

  /**
   * Handles editing of an annotation.
   * @function handleEdit
   * @returns {void}
   */
  const handleEdit = () => {
    const {
      addCompanionWindow,
    } = context;
    const { annotationid } = props;

    addCompanionWindow('annotationCreation', {
      annotationid,
      position: 'right',
    });
  };
    /**
     * Checks if a given annotation ID is editable.
     * @returns {boolean} Returns true if the annotation ID is editable, false otherwise.
     */
  const editable = () => {
    const {
      annotationsOnCanvases,
      canvases,
    } = context;
    const { annotationid } = props;
    const annoIds = canvases.map((canvas) => {
      if (annotationsOnCanvases[canvas.id]) {
        // returns the id of all editable annotations for all canvases in `annotationsOnCanvas`
        return flatten(Object.entries(annotationsOnCanvases[canvas.id])
          .map(([key, value]) => {
            if (value.json && value.json.items) {
              // Drafts are editable too: the editor builds their maeData.
              return value.json.items.filter((item) => item.maeData || isDraft(item, draftMarker))
                .map((item) => item.id);
            }
            return [];
          }));
      }
      return [];
    });
    return flatten(annoIds)
      .includes(annotationid);
  };

  // TODO perhaps M4 regression with props
  const { t } = useTranslation();

  // Drafts get their badge and Accept / Reject inside their own list item.
  const draftActions = draft && annotationCanvasId
    && context.config?.annotation?.readonly !== true && (
    <DraftItemActions
      annotation={annotationData}
      canvasId={annotationCanvasId}
      language={context.config?.language}
      marker={draftMarker}
      receiveAnnotation={context.receiveAnnotation}
      storageAdapter={context.storageAdapter}
    />
  );

  // A published annotation that someone checked (e.g. an accepted AI suggestion) says who.
  const review = !draft && reviewLabel(t, annotationData);
  const reviewLine = review && (
    <Typography
      component="div"
      variant="caption"
      color="text.secondary"
      data-testid="annotation-review"
      sx={{ mt: 0.5 }}
    >
      {review}
    </Typography>
  );
  const footer = draftActions || reviewLine;

  return (
    <div
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      className="mirador-annotation-list-item"
      data-testid="mirador-annotation-list-item"
      ref={ref}
    >
      {(isHovering && editable()) && (
        <div>
          <ToggleButtonGroup
            aria-label="annotation tools"
            size="small"
            sx={{
              bgcolor: theme.palette.background.paper,
              borderRadius: theme.shape.borderRadius,
              boxShadow: theme.shadows[2],
              position: 'absolute',
              right: 0,
              zIndex: theme.zIndex.modal + 1,
            }}
          >
            {context.config?.annotation.debug && (
            <Tooltip title={t('debugAnnotation')}>
              <span>
                <ToggleButton
                  aria-label="Debug"
                  onClick={() => console.log(annotationData)}
                  value="debug"
                >
                  <SettingsIcon />
                </ToggleButton>
              </span>
            </Tooltip>
            )}

            {!!creatorName(annotationData?.creator) && (
            <Tooltip
              title={(
                <WhoAndWhenFormSection
                  creator={annotationData.creator}
                  creationDate={annotationData.creationDate}
                  lastEditor={annotationData.lastEditor}
                  lastSavedDate={annotationData.lastSavedDate}
                  displayMode={TOOLTIP_MODE}
                  t={t}
                />
                                )}
            >
              <span>
                <ToggleButton aria-label="Metadata" value="metadata">
                  <InfoIcon />
                </ToggleButton>
              </span>
            </Tooltip>
            )}

            {context.config?.annotation?.readonly !== true && [
              <Tooltip
                title={t('edit_annotation')}
                key="edit"
              >
                <span>
                  <ToggleButton
                    aria-label="Edit"
                    onClick={context.windowViewType === 'single' ? handleEdit : context.toggleSingleCanvasDialogOpen}
                    value="edit"
                    disabled={!context.annotationEditCompanionWindowIsOpened}
                  >
                    <EditIcon />
                  </ToggleButton>
                </span>
              </Tooltip>,

              <Tooltip title={t('duplicate_annotation')} key="duplicate">
                <span>
                  <ToggleButton
                    aria-label={t('duplicate_annotation')}
                    onClick={handleDuplicate}
                    value="duplicate"
                  >
                    <DuplicateIcon />
                  </ToggleButton>
                </span>
              </Tooltip>,

              <Tooltip title={<HotkeyTooltip label={t('deleteAnnotation')} action="delete" />} key="delete">
                <span>
                  <ToggleButton
                    aria-label="Delete"
                    onClick={() => setIsConfirmingDelete(true)}
                    value="delete"
                    disabled={!context.annotationEditCompanionWindowIsOpened}
                  >
                    <DeleteIcon />
                  </ToggleButton>
                </span>
              </Tooltip>,
            ]}
          </ToggleButtonGroup>
        </div>

      )}
      <DeleteAnnotationDialog
        onCancel={() => setIsConfirmingDelete(false)}
        onConfirm={() => {
          setIsConfirmingDelete(false);
          handleDelete();
        }}
        open={isConfirmingDelete}
        title={annotationTitle(annotationData, context.config?.language)}
      />
      {/* eslint-disable-next-line react/jsx-props-no-spreading, react/prop-types */}
      <li {...props} style={draftActions ? draftItemStyle(theme, props.style) : props.style}>
        {footer ? (
          // The list item is a row: stack the text and the draft actions (or the reviewer)
          // so they read as one.
          <div style={{ minWidth: 0, width: '100%' }}>
            {props.children}
            {footer}
          </div>
        ) : props.children}
      </li>
    </div>
  );
});

CanvasListItem.propTypes = {
  annotationEditCompanionWindowIsOpened: PropTypes.bool.isRequired,
  annotationid: PropTypes.string.isRequired,
  children: PropTypes.oneOfType([PropTypes.func, PropTypes.node]).isRequired,
};

export default CanvasListItem;
