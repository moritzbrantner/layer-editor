import {
  canRedoEditorHistory,
  canUndoEditorHistory,
  commitEditorSnapshotHistory,
  createEditorSnapshotHistory,
  createStableEditorJsonEquals,
  recordEditorSnapshotHistorySelectionAfter,
  redoEditorSnapshotHistory,
  undoEditorSnapshotHistory,
  type EditorSnapshotHistory,
  type EditorSnapshotHistorySelection,
} from "@moenarch/editor-core";

import {
  defaultLayerEditorSelection,
  normalizeLayerEditorDocument,
  type LayerEditorDocument,
  type LayerEditorSelection,
} from "./core";

export const defaultLayerEditorHistoryLimit = 100;

/** The selection when an edit was made (undo restores it) and right after it (redo restores it). */
export type LayerEditorHistorySelection = EditorSnapshotHistorySelection<LayerEditorSelection>;

/**
 * Undo and redo stacks of layer editor documents, with the selection around each edit. It is
 * editor-core's snapshot history, and every entry carries a selection:
 *
 * - `pastSelections` and `futureSelections` are aligned with `past` and `future`. Undo restores an
 *   entry's `before`, redo its `after`.
 * - `selection` is the one recorded with `present`: the `after` of the latest commit or redo, the
 *   `before` of the latest undo, and empty in a new history. Editors show it after each of these
 *   steps. It is a record, not the current selection: that stays with the host, and selecting
 *   alone never changes the history.
 *
 * Selections are stored as given. Editors prune their ids to the document they show.
 */
export type LayerEditorHistoryState<
  TLayerData = Record<string, unknown>,
  TGroupData = Record<string, unknown>,
  TSourceData = Record<string, unknown>,
> = EditorSnapshotHistory<
  LayerEditorDocument<TLayerData, TGroupData, TSourceData>,
  LayerEditorSelection
> & {
  readonly pastSelections: readonly LayerEditorHistorySelection[];
  readonly futureSelections: readonly LayerEditorHistorySelection[];
  readonly selection: LayerEditorSelection;
};

export type LayerEditorHistoryOptions = {
  limit?: number;
};

export type LayerEditorHistoryCommitOptions = LayerEditorHistoryOptions & {
  /** The selection when the edit was made. Undo restores it. */
  selectionBefore: LayerEditorSelection;
  /** The selection the edit produced. Redo restores it. Defaults to `selectionBefore`. */
  selectionAfter?: LayerEditorSelection;
};

export function createLayerEditorHistory<
  TLayerData = Record<string, unknown>,
  TGroupData = Record<string, unknown>,
  TSourceData = Record<string, unknown>,
>(
  document: LayerEditorDocument<TLayerData, TGroupData, TSourceData>,
): LayerEditorHistoryState<TLayerData, TGroupData, TSourceData> {
  return {
    ...createEditorSnapshotHistory<
      LayerEditorDocument<TLayerData, TGroupData, TSourceData>,
      LayerEditorSelection
    >(document, { normalize: normalizeLayerEditorDocument }),
    pastSelections: [],
    futureSelections: [],
    selection: defaultLayerEditorSelection,
  };
}

/**
 * Adds an edit with the selection around it. A document equal to `present` adds nothing and
 * returns `history` itself, so a selection change alone is never an edit.
 */
export function commitLayerEditorHistory<
  TLayerData = Record<string, unknown>,
  TGroupData = Record<string, unknown>,
  TSourceData = Record<string, unknown>,
>(
  history: LayerEditorHistoryState<TLayerData, TGroupData, TSourceData>,
  document: LayerEditorDocument<TLayerData, TGroupData, TSourceData>,
  options: LayerEditorHistoryCommitOptions,
): LayerEditorHistoryState<TLayerData, TGroupData, TSourceData> {
  const nextDocument = normalizeLayerEditorDocument(document);
  const equals =
    createStableEditorJsonEquals<LayerEditorDocument<TLayerData, TGroupData, TSourceData>>();
  if (equals(history.present, nextDocument)) {
    return history;
  }

  return withRecordedSelections(
    commitEditorSnapshotHistory(history, nextDocument, {
      equals,
      limit: normalizeLayerEditorHistoryLimit(options.limit),
      selectionBefore: options.selectionBefore,
      selectionAfter: options.selectionAfter,
    }),
  );
}

/**
 * Replaces the selection recorded after the latest edit. For hosts that commit a document from
 * `onDocumentChange` and learn the selection the edit produced from the `onSelectionChange` that
 * follows it. Never adds an edit.
 */
export function recordLayerEditorHistorySelectionAfter<
  TLayerData = Record<string, unknown>,
  TGroupData = Record<string, unknown>,
  TSourceData = Record<string, unknown>,
>(
  history: LayerEditorHistoryState<TLayerData, TGroupData, TSourceData>,
  selection: LayerEditorSelection,
): LayerEditorHistoryState<TLayerData, TGroupData, TSourceData> {
  return withRecordedSelections(recordEditorSnapshotHistorySelectionAfter(history, selection));
}

export function undoLayerEditorHistory<
  TLayerData = Record<string, unknown>,
  TGroupData = Record<string, unknown>,
  TSourceData = Record<string, unknown>,
>(
  history: LayerEditorHistoryState<TLayerData, TGroupData, TSourceData>,
): LayerEditorHistoryState<TLayerData, TGroupData, TSourceData> {
  return withRecordedSelections(undoEditorSnapshotHistory(history));
}

export function redoLayerEditorHistory<
  TLayerData = Record<string, unknown>,
  TGroupData = Record<string, unknown>,
  TSourceData = Record<string, unknown>,
>(
  history: LayerEditorHistoryState<TLayerData, TGroupData, TSourceData>,
): LayerEditorHistoryState<TLayerData, TGroupData, TSourceData> {
  return withRecordedSelections(redoEditorSnapshotHistory(history));
}

export function resetLayerEditorHistory<
  TLayerData = Record<string, unknown>,
  TGroupData = Record<string, unknown>,
  TSourceData = Record<string, unknown>,
>(
  document: LayerEditorDocument<TLayerData, TGroupData, TSourceData>,
): LayerEditorHistoryState<TLayerData, TGroupData, TSourceData> {
  return createLayerEditorHistory(document);
}

export function canUndoLayerEditorHistory<
  TLayerData = Record<string, unknown>,
  TGroupData = Record<string, unknown>,
  TSourceData = Record<string, unknown>,
>(history: LayerEditorHistoryState<TLayerData, TGroupData, TSourceData>) {
  return canUndoEditorHistory(history);
}

export function canRedoLayerEditorHistory<
  TLayerData = Record<string, unknown>,
  TGroupData = Record<string, unknown>,
  TSourceData = Record<string, unknown>,
>(history: LayerEditorHistoryState<TLayerData, TGroupData, TSourceData>) {
  return canRedoEditorHistory(history);
}

function normalizeLayerEditorHistoryLimit(limit: number | undefined) {
  return Math.max(1, Math.trunc(limit ?? defaultLayerEditorHistoryLimit));
}

/**
 * Editor-core types the selection fields as optional, because its histories may record none. A
 * layer editor history starts with them and every commit records a selection, so each history
 * editor-core returns for one still has them.
 */
function withRecordedSelections<TLayerData, TGroupData, TSourceData>(
  history: EditorSnapshotHistory<
    LayerEditorDocument<TLayerData, TGroupData, TSourceData>,
    LayerEditorSelection
  >,
): LayerEditorHistoryState<TLayerData, TGroupData, TSourceData> {
  return history as LayerEditorHistoryState<TLayerData, TGroupData, TSourceData>;
}
