import {
  canRedoLayerEditorHistory,
  canUndoLayerEditorHistory,
  commitLayerEditorHistory,
  createLayerEditorHistory,
  recordLayerEditorHistorySelectionAfter,
  redoLayerEditorHistory,
  resetLayerEditorHistory,
  undoLayerEditorHistory,
  type LayerEditorHistoryOptions,
  type LayerEditorHistoryState,
} from "./history";
import {
  addLayerEditorLayer,
  removeLayerEditorLayers,
  setLayerEditorLayersOpacity,
  updateLayerEditorLayer,
  updateLayerEditorLayers,
  type LayerEditorDocument,
  type LayerEditorSelection,
} from "./core";

const document: LayerEditorDocument = {
  layers: [{ id: "layer", kind: "shape", label: "Layer" }],
};

function select(...layerIds: string[]): LayerEditorSelection {
  return { layerIds, primaryLayerId: layerIds.at(-1) ?? null };
}

/** An edit made with nothing selected. */
function commit(
  history: LayerEditorHistoryState,
  nextDocument: LayerEditorDocument,
  options: LayerEditorHistoryOptions = {},
) {
  return commitLayerEditorHistory(history, nextDocument, {
    ...options,
    selectionBefore: select(),
  });
}

describe("@moritzbrantner/layer-editor history", () => {
  test("commits, undoes, redoes, and resets document state", () => {
    const history = createLayerEditorHistory(document);
    const nextDocument = updateLayerEditorLayer(document, "layer", { opacity: 0.4 });
    const committed = commit(history, nextDocument);

    expect(committed.past).toHaveLength(1);
    expect(committed.present.layers[0]?.opacity).toBe(0.4);

    const undone = undoLayerEditorHistory(committed);
    expect(undone.present.layers[0]?.opacity).toBe(1);

    const redone = redoLayerEditorHistory(undone);
    expect(redone.present.layers[0]?.opacity).toBe(0.4);

    expect(resetLayerEditorHistory(nextDocument).past).toEqual([]);
  });

  test("reports undo and redo availability at each history boundary", () => {
    const initial = createLayerEditorHistory(document);
    expect(canUndoLayerEditorHistory(initial)).toBe(false);
    expect(canRedoLayerEditorHistory(initial)).toBe(false);

    const changed = updateLayerEditorLayer(document, "layer", { opacity: 0.7 });
    const committed = commit(initial, changed);
    expect(canUndoLayerEditorHistory(committed)).toBe(true);
    expect(canRedoLayerEditorHistory(committed)).toBe(false);

    const undone = undoLayerEditorHistory(committed);
    expect(canUndoLayerEditorHistory(undone)).toBe(false);
    expect(canRedoLayerEditorHistory(undone)).toBe(true);

    const redone = redoLayerEditorHistory(undone);
    expect(canUndoLayerEditorHistory(redone)).toBe(true);
    expect(canRedoLayerEditorHistory(redone)).toBe(false);
  });

  test("reset clears both undo and redo history", () => {
    const changed = updateLayerEditorLayer(document, "layer", { opacity: 0.7 });
    const undone = undoLayerEditorHistory(commit(createLayerEditorHistory(document), changed));
    expect(undone.future).toHaveLength(1);

    const reset = resetLayerEditorHistory(undone.present);
    expect(reset.past).toEqual([]);
    expect(reset.future).toEqual([]);
    expect(canUndoLayerEditorHistory(reset)).toBe(false);
    expect(canRedoLayerEditorHistory(reset)).toBe(false);
  });

  test("skips equivalent commits", () => {
    const history = createLayerEditorHistory(document);
    expect(commit(history, document)).toBe(history);
  });

  test("trims history to the configured limit", () => {
    const history = createLayerEditorHistory(document);
    const first = updateLayerEditorLayer(document, "layer", { opacity: 0.8 });
    const second = updateLayerEditorLayer(document, "layer", { opacity: 0.6 });
    const third = updateLayerEditorLayer(document, "layer", { opacity: 0.4 });

    const committed = [first, second, third].reduce(
      (currentHistory, nextDocument) => commit(currentHistory, nextDocument, { limit: 2 }),
      history,
    );

    expect(committed.past).toHaveLength(2);
    expect(committed.past[0]?.layers[0]?.opacity).toBe(0.8);
  });

  test("keeps at least one past entry for invalid history limits", () => {
    const history = createLayerEditorHistory(document);
    const first = updateLayerEditorLayer(document, "layer", { opacity: 0.8 });
    const second = updateLayerEditorLayer(document, "layer", { opacity: 0.6 });
    const committed = commit(commit(history, first, { limit: 0 }), second, { limit: 0 });

    expect(committed.past).toHaveLength(1);
    expect(committed.past[0]?.layers[0]?.opacity).toBe(0.8);
  });

  test("clears future entries when committing after undo", () => {
    const first = updateLayerEditorLayer(document, "layer", { opacity: 0.8 });
    const second = updateLayerEditorLayer(document, "layer", { opacity: 0.6 });
    const undone = undoLayerEditorHistory(
      commit(commit(createLayerEditorHistory(document), first), second),
    );
    const next = updateLayerEditorLayer(undone.present, "layer", { opacity: 0.2 });
    const committed = commit(undone, next);

    expect(undone.future).toHaveLength(1);
    expect(committed.future).toEqual([]);
  });

  test("skips no-op batch updates and records meaningful batch updates", () => {
    const history = createLayerEditorHistory(document);
    const noOpDocument = updateLayerEditorLayers(history.present, ["missing"], { opacity: 0.2 });
    const skipped = commit(history, noOpDocument);
    expect(skipped).toBe(history);

    const nextDocument = setLayerEditorLayersOpacity(history.present, ["layer"], 0.4);
    const committed = commit(history, nextDocument);
    expect(committed.past).toHaveLength(1);
    expect(committed.present.layers[0]?.opacity).toBe(0.4);
  });

  test("redo pushes current present into past", () => {
    const nextDocument = updateLayerEditorLayer(document, "layer", { opacity: 0.4 });
    const undone = undoLayerEditorHistory(commit(createLayerEditorHistory(document), nextDocument));
    const redone = redoLayerEditorHistory(undone);

    expect(redone.past.at(-1)?.layers[0]?.opacity).toBe(1);
    expect(redone.present.layers[0]?.opacity).toBe(0.4);
  });
});

describe("@moritzbrantner/layer-editor history selection", () => {
  const copy = { id: "copy", kind: "shape", label: "Copy" };
  const withCopy = addLayerEditorLayer(document, copy);

  test("a new history records no edit and an empty selection", () => {
    const history = createLayerEditorHistory(document);

    expect(history.pastSelections).toEqual([]);
    expect(history.futureSelections).toEqual([]);
    expect(history.selection).toEqual(select());
  });

  test("undo restores the selection from before the edit, redo the one after it", () => {
    const committed = commitLayerEditorHistory(createLayerEditorHistory(document), withCopy, {
      selectionBefore: select("layer"),
      selectionAfter: select("copy"),
    });
    expect(committed.selection).toEqual(select("copy"));
    expect(committed.pastSelections).toEqual([{ before: select("layer"), after: select("copy") }]);

    const undone = undoLayerEditorHistory(committed);
    expect(undone.selection).toEqual(select("layer"));
    expect(undone.pastSelections).toEqual([]);
    expect(undone.futureSelections).toEqual([{ before: select("layer"), after: select("copy") }]);

    const redone = redoLayerEditorHistory(undone);
    expect(redone.selection).toEqual(select("copy"));
    expect(redone.pastSelections).toEqual([{ before: select("layer"), after: select("copy") }]);
    expect(redone.futureSelections).toEqual([]);
  });

  test("undoing a removal restores the removed layer's selection", () => {
    const committed = commitLayerEditorHistory(
      createLayerEditorHistory(withCopy),
      removeLayerEditorLayers(withCopy, ["copy"]),
      { selectionBefore: select("copy"), selectionAfter: select("layer") },
    );

    expect(undoLayerEditorHistory(committed).selection).toEqual(select("copy"));
  });

  test("an edit that leaves the selection alone records it as before and after", () => {
    const committed = commitLayerEditorHistory(
      createLayerEditorHistory(document),
      updateLayerEditorLayer(document, "layer", { opacity: 0.4 }),
      { selectionBefore: select("layer") },
    );

    expect(committed.pastSelections).toEqual([{ before: select("layer"), after: select("layer") }]);
  });

  test("a selection change without a document change is not an edit", () => {
    const history = createLayerEditorHistory(document);

    expect(
      commitLayerEditorHistory(history, document, {
        selectionBefore: select(),
        selectionAfter: select("layer"),
      }),
    ).toBe(history);
    expect(recordLayerEditorHistorySelectionAfter(history, select("layer"))).toBe(history);
  });

  test("records the selection an edit produced after its document was committed", () => {
    const committed = commitLayerEditorHistory(createLayerEditorHistory(document), withCopy, {
      selectionBefore: select("layer"),
    });
    const recorded = recordLayerEditorHistorySelectionAfter(committed, select("copy"));

    expect(recorded.past).toBe(committed.past);
    expect(recorded.selection).toEqual(select("copy"));
    expect(recorded.pastSelections).toEqual([{ before: select("layer"), after: select("copy") }]);
    expect(undoLayerEditorHistory(recorded).selection).toEqual(select("layer"));
  });

  test("selections stay aligned with the documents when the limit drops the oldest edit", () => {
    const opacities = [0.8, 0.6, 0.4];
    const committed = opacities.reduce(
      (history, opacity, index) =>
        commitLayerEditorHistory(history, updateLayerEditorLayer(document, "layer", { opacity }), {
          limit: 2,
          selectionBefore: select(`before-${index}`),
          selectionAfter: select(`after-${index}`),
        }),
      createLayerEditorHistory(document),
    );

    expect(committed.past.map((past) => past.layers[0]?.opacity)).toEqual([0.8, 0.6]);
    expect(committed.pastSelections).toEqual([
      { before: select("before-1"), after: select("after-1") },
      { before: select("before-2"), after: select("after-2") },
    ]);

    const undone = undoLayerEditorHistory(undoLayerEditorHistory(committed));
    expect(undone.present.layers[0]?.opacity).toBe(0.8);
    expect(undone.selection).toEqual(select("before-1"));
    expect(canUndoLayerEditorHistory(undone)).toBe(false);
  });

  test("a commit after undo drops the redoable selections with their documents", () => {
    const undone = undoLayerEditorHistory(
      commitLayerEditorHistory(createLayerEditorHistory(document), withCopy, {
        selectionBefore: select("layer"),
        selectionAfter: select("copy"),
      }),
    );
    const committed = commitLayerEditorHistory(
      undone,
      updateLayerEditorLayer(document, "layer", { opacity: 0.2 }),
      { selectionBefore: select("layer") },
    );

    expect(committed.future).toEqual([]);
    expect(committed.futureSelections).toEqual([]);
  });

  test("reset starts over without selections", () => {
    const committed = commitLayerEditorHistory(createLayerEditorHistory(document), withCopy, {
      selectionBefore: select("layer"),
      selectionAfter: select("copy"),
    });
    const reset = resetLayerEditorHistory(committed.present);

    expect(reset.pastSelections).toEqual([]);
    expect(reset.selection).toEqual(select());
  });
});
