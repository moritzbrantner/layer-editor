import {
  canRedoLayerEditorHistory,
  canUndoLayerEditorHistory,
  commitLayerEditorHistory,
  createLayerEditorHistory,
  redoLayerEditorHistory,
  undoLayerEditorHistory,
  useLayerEditorController,
  type LayerEditorHistoryState,
  type LayerEditorSelection,
} from "@moritzbrantner/layer-editor";
import { useEffect, useRef, useState } from "react";

import { createExampleLayer } from "./example-state";
import {
  examples,
  type ExampleDocument,
  type ExampleDocuments,
  type ExampleKey,
  type ExampleLayerData,
  type ExampleSourceData,
} from "./example-types";
import { orderLayersLikeList } from "./example-utils";

type ExampleHistory = LayerEditorHistoryState<
  ExampleLayerData,
  Record<string, unknown>,
  ExampleSourceData
>;

/** Changes of one property that follow each other this closely are one step to undo. */
const sameEditMs = 1000;

/** The open example: its document with one history for every kind of edit, and its selection. */
export function useExampleEditor(example: ExampleKey, documents: ExampleDocuments) {
  const [histories, setHistories] = useState<Record<ExampleKey, ExampleHistory>>(() => ({
    geojson: createLayerEditorHistory(documents.geojson),
    image: createLayerEditorHistory(documents.image),
    svg: createLayerEditorHistory(documents.svg),
  }));
  const [selections, setSelections] = useState<Record<ExampleKey, LayerEditorSelection>>({
    geojson: examples.geojson.selection,
    image: examples.image.selection,
    svg: examples.svg.selection,
  });
  const [deleted, setDeleted] = useState<{ example: ExampleKey; labels: string[] } | null>(null);
  const lastEdit = useRef<{ history: ExampleHistory; property: string; time: number } | null>(null);

  const history = histories[example];
  const document = history.present;
  const selection = selections[example];
  const initialDocument = documents[example];

  const setHistory = (next: ExampleHistory) =>
    setHistories((current) => ({ ...current, [example]: next }));
  const setSelection = (next: LayerEditorSelection) =>
    setSelections((current) => ({ ...current, [example]: next }));

  /** `property` names what a slider, color picker or text field is changing. */
  const commit = (nextDocument: ExampleDocument, property?: string) => {
    const last = lastEdit.current;
    const continues =
      property !== undefined &&
      last?.property === property &&
      last.history === history &&
      Date.now() - last.time < sameEditMs;
    const next = commitLayerEditorHistory(
      continues ? undoLayerEditorHistory(history) : history,
      orderLayersLikeList(nextDocument),
    );
    lastEdit.current =
      property === undefined ? null : { history: next, property, time: Date.now() };

    const labels = document.layers
      .filter((layer) => !nextDocument.layers.some((item) => item.id === layer.id))
      .map((layer) => layer.label);
    setDeleted(labels.length > 0 ? { example, labels } : null);
    setHistory(next);
  };

  const travel = (next: ExampleHistory) => {
    const returned = next.present.layers
      .filter((layer) => !document.layers.some((item) => item.id === layer.id))
      .map((layer) => layer.id);
    if (returned.length > 0) {
      setSelection({ layerIds: returned, primaryLayerId: returned[0] });
    }
    setDeleted(null);
    setHistory(next);
  };
  const undo = () => travel(undoLayerEditorHistory(history));
  const redo = () => travel(redoLayerEditorHistory(history));

  const controller = useLayerEditorController<
    ExampleLayerData,
    Record<string, unknown>,
    ExampleSourceData
  >({
    createLayer: ({ existingIds }) => createExampleLayer(example, existingIds),
    document,
    onDocumentChange: (next) => commit(next),
    onSelectionChange: setSelection,
    selection,
  });

  // The shortcuts work wherever the focus is, except where a text field has its own undo.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (!(event.ctrlKey || event.metaKey) || event.altKey || (key !== "z" && key !== "y")) {
        return;
      }
      if (
        event.target instanceof Element &&
        event.target.closest('input:not([type="color"]), textarea, [role="dialog"]')
      ) {
        return;
      }

      event.preventDefault();
      if (key === "y" || event.shiftKey) {
        redo();
      } else {
        undo();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  return {
    canRedo: canRedoLayerEditorHistory(history),
    canStartOver: document !== initialDocument && history.past.length > 0,
    canUndo: canUndoLayerEditorHistory(history),
    commit,
    controller,
    deletedLabels: deleted?.example === example ? deleted.labels : null,
    document,
    initialDocument,
    redo,
    selection,
    setSelection,
    startOver: () => {
      commit(initialDocument);
      setDeleted(null);
      setSelection(examples[example].selection);
    },
    undo,
  };
}
