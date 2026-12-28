# Changelog

Entries types:

- `ADDED` for new features.
- `CHANGED` for changes in existing functionality.
- `DEPRECATED` for soon-to-be removed features.
- `REMOVED` for now removed features.
- `FIXED` for any bug fixes.
- `SECURITY` to invite users to upgrade in case of vulnerabilities.

## [Unreleased]

- FIXED : The drawing area of the annotation editor covers the canvas where Mirador draws it, so shapes keep their position and size when the canvas size differs from the image size (an image with another aspect ratio, several images, or an image painted on a `#xywh` fragment), in book view, and after a pan (https://github.com/TETRAS-IIIF/mirador-annotation-editor/issues/267)

## [1.5.1]

- FIXED : Saving an annotation edited with the multiple-body editor keeps the bodies the editor doesn't manage (an `assessing` note, `linking` sources, a second text body, ...). They used to be dropped, as `body` was rebuilt from the text body and tags only. The text body and tags come first, then the kept bodies in their original order (https://github.com/TETRAS-IIIF/mmu-agents-backend/issues/43)

## [1.5.0]

- FIXED : react-konva is kept on 19.2.x (`~19.2.7`). react-konva 19.3 is bundled in the published files and refuses React 19.2, which crashes a site still on React 19.2 at load
- SECURITY : dompurify updated to 3.5.1, bundled in the published files (https://github.com/TETRAS-IIIF/mirador-annotation-editor/pull/285)
- CHANGED : Same review words as Mirador Multi User. French: "Suggestion de l’IA" (was "Suggérée par l’IA"), "Modifier" (was "Éditer"), "Enregistrer" (was "Sauvegarder"). The drafts footer shows Accept all before Reject all, as every review view does. A test checks that every English string has a French one with the same {{variables}}
- CHANGED : Clearer AI wording. A draft's badge in the annotation list and the editor banner say "Suggested by AI (<model>), not yet checked" (the model when known) instead of "DRAFT · AI" / "Suggested by <model>". A published annotation whose content records a reviewer (`reviewedBy`, with `lastReviewed`, as written by Mirador Multi User when a draft is accepted) shows "Suggested by AI (<model>) · Checked by <name>" under its text (just "Checked by <name>" without a `generator`)
- ADDED : "Reject all" and "Accept all" in the drafts footer ask for confirmation first, in a dialog stating how many drafts they affect (Cancel is focused; Escape cancels). Single Accept / Reject are unchanged
- ADDED : Tool keys in the annotation editor: V select, R rectangle, C circle (ellipse in the drawing mode), P polygon, F freehand, T text. Each tool button shows a label under its icon and its key in the tooltip. Keys are ignored while typing in a field
- ADDED : Freehand tool button. FIXED : freehand drawing, which failed on the first mouse move
- ADDED : Undo / redo of drawing changes (Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y, and Undo / Redo buttons), up to 50 steps
- ADDED : Duplicate the selected shape (Ctrl+D or the Duplicate button), and Duplicate annotation in the annotation list
- ADDED : Next / previous annotation of the visible canvases (J / K, and Previous / Next buttons under the annotation list), off while an editor is open
- ADDED : Save and create next button in the editor footer
- CHANGED : Enter saves only a note, text or tag annotation that has a target and some content, and otherwise says what is missing. The Save button is unchanged
- FIXED : An annotation whose `creator` (or `lastEditor`) is an object such as `{ type: "Person", name: "…" }`, or an array, shows the name instead of "[object Object]"
- FIXED : A key MAE uses no longer also acts in OpenSeadragon when its canvas has the focus (R rotating, F flipping, A panning, J/K changing page): MAE cancels OpenSeadragon's action through its `canvas-key` event. Keys MAE doesn't use in the current state (R without an open editor) still go to OpenSeadragon
- CHANGED : Hotkeys no longer fire with Ctrl or Alt held (except their own Ctrl combinations), so Ctrl+V, Ctrl+A and the like keep their usual meaning
- FIXED : The drafts footer ("N drafts, Reject all, Accept all") no longer covers the annotation list: it sits under the list, sticky at the bottom of the companion window with an opaque background. In a narrow window its text and buttons no longer wrap word by word (the buttons move to a second line together), and in book view it is shown once, under the last canvas
- CHANGED : Draft actions in the annotation list sit inside the draft's own item, after its text: the item gets a left border and a light tint in the draft color, and Accept / Reject are check / cross icon buttons (tooltips "Accept (publish)" / "Reject (delete)", labels naming the annotation). They used to be a bar outside the item, below its divider, which read as belonging to the next annotation
- ADDED : The demo marks annotations with `"x-status": "draft"` as drafts
- FIXED : MUI 9: layout props (`alignItems`, `justifyContent`, `padding`) moved into `sx` in the draft actions, the annotation form header and footer, and the unsupported-media panel; they were reaching the DOM
- FIXED : Hotkey hints in tooltips render as `<kbd>` (they rendered an unknown `<hotkey>` element)
- FIXED : MUI 9: the overlay tool bar no longer passes Grid's legacy `item` / `xs` props, which reached the DOM. MUI 7 already ignored them, so the layout is unchanged
- ADDED : Draft annotations (`annotations.draftMarker`): badge and Accept / Reject in the annotation list, Accept all / Reject all, editor banner; Save publishes a draft. Drafts without `maeData` open in the regular editor
- SECURITY : Sanitize comment-template HTML before rendering it in the merge-confirmation dialog (stored XSS) (#196)
- ADDED : Ask for confirmation before deleting an annotation, from the Delete/Backspace hotkey and the annotation list (#196)
- ADDED : Export `convertIIIFAnnoToMaeData` from the package entry point (#196)
- ADDED : `build:watch` npm script (#196)
- CHANGED : `react-redux` is now a peer dependency (`^8 || ^9`, same as Mirador) instead of being bundled (#196)
- CHANGED : Annotation template files grouped under `src/annotationForm/templates/` (`builtin/`, `examples/`, `templateComponents/`, `kit.js`, `registry.jsx`) (#196)
- CHANGED : `LocalStorageAdapter.all()` adds `maeData` to annotations not created through MAE so they are editable (#196)
- FIXED : Backspace/Delete typed in a text field no longer deletes the selected shape (#196)
- FIXED : Saga-only plugin no longer enters Mirador's Window render chain (#196)
- FIXED : `CanvasListItem` forwarded ref lost by `withTranslation()` (MUI focus warning, `t` prop leaked onto `<li>`) (#196)
- FIXED : `types` condition added to the package `exports` map (#196)
- FIXED : Wrong `toolState` / `selectedShapeId` prop types (#196)
- REMOVED : Unused `AdvancedAnnotationEditor` component (#196)

## [1.4.1]

- FIXED : Compatibility with Mirador 4.3 / MUI 9 (#273). Drop the `@mui/system` peer dependency so the MUI version follows Mirador's (MUI 7 for Mirador 4.2.x, MUI 9 for Mirador 4.3+)

## [1.3.3 ]

- SECURITY : Update dependencies to fix vulnerabilities
- FIXED : Fix white background on generated annotation
- FIXED : Polygon tools

## [1.3.2 ]

- SECURITY : Update dependencies to fix vulnerabilities

## [ 1.3.1 ]

- SECURITY : Update dependencies to fix vulnerabilities
- REMOVED : Draftsj deps removed from package.json

## [ 1.2.3 ]

- CHANGED : UX improvement when drawing shape
- FIXED : default body annotation value when value left empty

## [ 1.2.2]

- CHANGED : UX improvement when drawing shape
- ADDED : maeData generation when annotation come form external source (ex : aiiinotate server)

## [ 1.2.1 ]

- FIX Correct the way to export module **Breaking change**. 

## [ 1.1.5 ]

- FIXED : Peer version of Mirador 

## [ 1.1.4 ]

- ADDED : Aiiinotate adapter
- FIXED : Npm package publish issues since moving to vite
- FIXED : Translation issue 
- FIXED : Error when no Quill config is provided

## [ 1.1.3 ]

- ADDED : Auto deploy 'stable' and 'latest' demo on github pages

## [ 1.1.2 ]

- FIXED : Fix regression from M4 update

## [ 1.1.1 ]

- FIXED : Fix regression from M4 update

## [ 1.1.0 ]

- ADDED : Mirador 4 support, some minor regression can be feared
- ADDED : React 19 and MUI 7 support
- FIXED : Minor regression about shape edition
- ADDED : Read only mode for annotation viewer
- CHANGED : Remove Webpack and use Vite for build
- CHANGED : Move to react-quill-new for rich text editor

## New changes not yet released

- ADD : readonly mode for annotation viewer

## [ 1.0.88]

- ADDED : Implement Multibody template
- ADDED : Tags suggestion in annotation edition
- FIXED : Use selector to get config data
- FIXED : Clean translation function call
- FIXED : Simplify IIIF annotation generation
- REMOVED : Remove unused code

## 1.0.80 (2025-02-05)

- FIXED : Wrong size of target after scaling shape
- FIXED : Window crash when opening new manifest if mae is already open

## 1.0.78 (2025-02-05)

- CHANGED : Display edit annotation button only if annotation is editable with MAE
- FIXED : Github CI/CD
- FIXED : Linting error issues





