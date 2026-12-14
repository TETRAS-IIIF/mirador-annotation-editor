import {
  Alert, Button, Divider, Grid, Tooltip,
} from '@mui/material';
import PropTypes from 'prop-types';
import React, {
  useContext, useEffect, useRef, useState,
} from 'react';
import WhoAndWhenFormSection, { SECTION_MODE } from '../../WhoAndWhenFormSection';
import { MAE_SAVE_EVENT } from '../../../hotkeys/hotkeysEvents';
import HotkeyTooltip from '../../../hotkeys/HotkeyTooltip';
import AnnotationEditorContext from '../../AnnotationEditorContext';
import { isAnnotationComplete } from '../../annotationCompleteness';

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

  const complete = isAnnotationComplete(annotationState);
  const completeRef = useRef(complete);
  completeRef.current = complete;
  // Enter was pressed on an incomplete annotation: say what is missing
  const [enterRefused, setEnterRefused] = useState(false);
  useEffect(() => {
    if (complete) setEnterRefused(false);
  }, [complete]);

  useEffect(() => {
    /** Enter (MAE_SAVE_EVENT) saves only a complete annotation; the Save button always saves */
    const handleSave = () => {
      if (!completeRef.current) {
        setEnterRefused(true);
        return;
      }
      saveRef.current();
    };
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
      {enterRefused && (
        <Alert severity="info" role="status" sx={{ mx: 1 }}>
          {t('enter_needs_content')}
        </Alert>
      )}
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
