import PropTypes from 'prop-types';
import Typography from '@mui/material/Typography';
import React from 'react';
import { ANONYMOUS_USER } from '../annotationAdapter/LocalStorageAdapter';
import creatorName from '../creatorName';

export const TOOLTIP_MODE = 'tooltip';
export const SECTION_MODE = 'section';

/**
 *
 * @param creator
 * @param creationDate
 * @param displayMode
 * @param lastEditor
 * @param lastSavedDate
 * @param t
 * @returns {React.JSX.Element|null}
 * @constructor
 */
function WhoAndWhenFormSection({
  creator,
  creationDate,
  lastEditor,
  lastSavedDate,
  displayMode,
  t,
}) {
  const creatorText = creatorName(creator);
  const lastEditorText = creatorName(lastEditor);
  if (!creatorText || !creationDate) {
    return null;
  }

  const creatorToDisplay = creatorText !== ANONYMOUS_USER ? creatorText : t('anonymous');
  const lastEditorToDisplay = lastEditorText !== ANONYMOUS_USER ? lastEditorText : t('anonymous');

  return (
    <>
      {
        displayMode === SECTION_MODE && (
          <Typography variant="formSectionTitle">
            {t('metadata')}
          </Typography>
        )
      }
      {
        displayMode === TOOLTIP_MODE && (
          <h1>
            {t('metadata')}
          </h1>
        )
      }
      <Typography>
        {t('createdByOn', {
          creationDate,
          creator: creatorToDisplay,
        })}
      </Typography>
      {
        (lastSavedDate && lastEditorText) && (
          <Typography>
            {t('lastEditedByOn', {
              lastEditor: lastEditorToDisplay,
              lastSavedDate,
            })}
          </Typography>
        )
      }
    </>
  );
}

const agentPropType = PropTypes.oneOfType([
  PropTypes.string,
  PropTypes.object,
  PropTypes.arrayOf(PropTypes.oneOfType([PropTypes.string, PropTypes.object])),
]);

WhoAndWhenFormSection.propTypes = {
  creationDate: PropTypes.string.isRequired,
  creator: agentPropType.isRequired,
  displayMode: PropTypes.string.isRequired,
  lastEditor: agentPropType.isRequired,
  lastSavedDate: PropTypes.string.isRequired,
  t: PropTypes.func.isRequired,
};

export default WhoAndWhenFormSection;
