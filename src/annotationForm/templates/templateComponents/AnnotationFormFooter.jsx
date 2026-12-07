import {
  Button, Divider, Grid, Tooltip,
} from '@mui/material';
import PropTypes from 'prop-types';
import React, { useContext, useEffect, useRef } from 'react';
import WhoAndWhenFormSection, { SECTION_MODE } from '../../WhoAndWhenFormSection';
import { MAE_SAVE_EVENT } from '../../../hotkeys/hotkeysEvents';
import HotkeyTooltip from '../../../hotkeys/HotkeyTooltip';
import AnnotationEditorContext from '../../AnnotationEditorContext';

/** Annotation form footer, save or cancel the edition/creation of an annotation */
function AnnotationFormFooter({
  annotationState,
  closeFormCompanionWindow,
  saveAnnotation,
  t,
}) {
  // Ref to not re-register on every render
  const saveRef = useRef(saveAnnotation);
  saveRef.current = saveAnnotation;
  const editor = useContext(AnnotationEditorContext);

  /** Save, then open a new, empty editor */
  const saveAndCreateNext = () => {
    editor.requestCreateNext();
    saveAnnotation();
  };

  useEffect(() => {
    /** When MAE_SAVE_EVENT triggers, validate form and save annotation */
    const handleSave = () => saveRef.current();
    document.addEventListener(MAE_SAVE_EVENT, handleSave);
    return () => document.removeEventListener(MAE_SAVE_EVENT, handleSave);
  }, []);

  return (
    <>
      {
        (annotationState.creator && annotationState.creationDate) && (
          <Grid container>
            <WhoAndWhenFormSection
              lastSavedDate={annotationState.lastSavedDate}
              lastEditor={annotationState.lastEditor}
              creator={annotationState.creator}
              creationDate={annotationState.creationDate}
              displayMode={SECTION_MODE}
              t={t}
            />
          </Grid>
        )
      }
      <Divider sx={{ m: 1 }} />
      <Grid sx={{ justifyContent: 'flex-end', mt: 1 }} container spacing={1}>
        <Tooltip title={<HotkeyTooltip label={t('cancel')} action="escape" />}>
          <Button
            sx={{ m: 1 }}
            onClick={closeFormCompanionWindow}
          >
            {t('cancel')}
          </Button>
        </Tooltip>
        {editor && (
          <Tooltip describeChild title={t('save_and_create_next_tooltip')}>
            <Button sx={{ m: 1 }} variant="outlined" onClick={saveAndCreateNext}>
              {t('save_and_create_next')}
            </Button>
          </Tooltip>
        )}
        <Tooltip title={<HotkeyTooltip label={t('save')} action="save" />}>
          <Button
            sx={{ m: 1 }}
            variant="contained"
            color="primary"
            type="submit"
            onClick={saveAnnotation}
          >
            {t('save')}
          </Button>
        </Tooltip>
      </Grid>
    </>
  );
}

AnnotationFormFooter.propTypes = {
  // eslint-disable-next-line react/forbid-prop-types
  annotationState: PropTypes.object.isRequired,
  closeFormCompanionWindow: PropTypes.func.isRequired,
  saveAnnotation: PropTypes.func.isRequired,
  t: PropTypes.func.isRequired,
};

export default AnnotationFormFooter;
