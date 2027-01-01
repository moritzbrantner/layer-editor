# Changelog

## Unreleased

### Added

- Added structural layer replacement primitives for host-defined merge and split workflows while preserving deterministic document order and explicit group placement.

- `LayerEditorPanel` rows can be dragged by touch, by a grip that shows on touch screens, and moved with Alt+↑ and Alt+↓. The layer menu has Move up and Move down.
- Group rows in `LayerEditorPanel` have buttons to hide and lock the group, and hidden layers are dimmed.

### Fixed

- Undo and redo restore the selection along with the document. Undoing a removal selects the restored layer again, and redoing a duplicate selects the copy again. They used to keep whatever was selected at that moment.
- Moving a layer up or down in `LayerEditorPanel` now moves it one place in the list. In a group, it used to change the drawing order but not the list.
- Grouping layers that already are in a group now moves them to the new group. It used to do nothing.
- Rename in the layer and group menus puts the focus into the name field.

### Changed

- **Breaking:** `LayerEditorHistoryState` carries the selection around each edit: `pastSelections` and `futureSelections`, aligned with `past` and `future`, and `selection`, the one recorded with `present`. `commitLayerEditorHistory` requires `selectionBefore` in its options and takes `selectionAfter`. A history stored without these fields is no longer a history: create a new one with `createLayerEditorHistory`. Hosts that pass `history` and `onHistoryChange` to `LayerEditorPanel` or `useLayerEditorController` need no change. `recordLayerEditorHistorySelectionAfter` is new, for hosts that commit from `onDocumentChange`.
- Tooltips in `LayerEditorPanel` name shortcuts after the visitor's keyboard: "Ctrl+D", or "⌘D" on Apple devices, instead of "Mod+D". The toolbar buttons carry `aria-keyshortcuts`.
- Add layer in `LayerEditorPanel` puts the new layer above the selected one, in its group, instead of at the bottom. `controller.addLayer(layer)` with a layer of your own still appends it.
- On touch screens, the buttons in `LayerEditorPanel` are 40 px, and the move arrows are in the layer menu only. On other screens the two arrows sit on top of each other, so names have more room.
- `LayerEditorPanel`'s toolbar now uses the shared `EditorToolbar`, `EditorToolbarGroup`, and `EditorToolbarButton` chrome from `@moritzbrantner/ui`. It is a single Tab stop named "Layer commands" with arrow-key, Home, and End navigation between enabled commands, labelled "Layer actions" and "History" groups, and shortcut hints in the command tooltips when `keyboardCommands` is enabled. `features.toolbar` and `features.historyControls` behave as before, and the `mb-layer-editor__toolbar`, `mb-layer-editor__toolbar-group`, and `mb-layer-editor__icon-button` class hooks remain.
- Pin prebuilt UI and Editor Core distributions. Consumers can install both packages without running their prepare scripts or overriding nested UI copies.
- The examples workbench uses `EditorPaneLayout` panes for layers, properties, and the serialized document, with resizable, collapsible docked panes on wide screens and overlay drawers on narrow ones. Layer opacity has an exact percentage input alongside its slider.
- Replaced the legacy `@moritzbrantner/editor-core` dependency and imports with the current `@moenarch/editor-core` package identity.
- Source-family verification now builds and tests Layer Editor against the current editor-core source checkout.
- Updated the layer entity projection to use the current generic `EditorEntityDocument` primitive instead of removed layer-specific editor-core helpers.
- Keyboard commands use editor-core’s `isEditorEditableTarget` directly. Removed the local `isEditableKeyboardTarget` copy.

## 0.2.0

### Added

- Added group visual state: `opacity` and `blendMode`.
- Added effective layer resolution helpers for host renderers.
- Added render stack helpers for ordered, filtered render consumption.
- Added batch layer update helpers for visibility, lock state, opacity, blend mode, style, and bounds.
- Added group state helpers for visibility, lock state, opacity, and blend mode.
- Added built-in parsing support for v1 serialized layer-editor documents.

### Changed

- Serialized documents now use schema version 2.
- Raw `readLayerEditorDocument` output is normalized.
- Document validation now reports invalid layer and group blend modes.
- Group normalization now defaults `visible`, `locked`, `opacity`, and `blendMode`.

### Migration Notes

- Existing v1 wrapped documents continue to parse automatically.
- Hosts that relied on invalid blend modes being accepted by validation should repair or omit those values before strict validation.
- Group objects may now be normalized with `opacity: 1` and `blendMode: "normal"`.
