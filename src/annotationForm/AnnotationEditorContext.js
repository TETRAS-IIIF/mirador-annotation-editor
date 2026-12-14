import React from 'react';

/**
 * Editor-wide actions for the template components, provided by AnnotationForm.
 * `requestCreateNext()`: the next save also opens a new, empty editor.
 * Templates rendered outside AnnotationForm get null and show no such action.
 */
const AnnotationEditorContext = React.createContext(null);

export default AnnotationEditorContext;
