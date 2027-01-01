/**
 * Undo and redo restore the selection along with the document (#110), as workflow-editor#273
 * decided for the editor family. The host below is the documented one: it keeps the history and
 * the selection in its own state and hands both to the controller.
 */
import { act, cleanup, renderHook } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, test } from "vitest";

import {
  addLayerEditorLayer,
  updateLayerEditorLayer,
  type LayerEditorDocument,
  type LayerEditorSelection,
} from "./core";
import {
  commitLayerEditorHistory,
  createLayerEditorHistory,
  type LayerEditorHistoryState,
} from "./history";
import { useLayerEditorController } from "./react-controller";

const document: LayerEditorDocument = {
  layers: [
    { id: "title", kind: "text", label: "Title" },
    { id: "photo", kind: "image", label: "Photo" },
    { id: "frame", kind: "shape", label: "Frame" },
  ],
};

function select(...layerIds: string[]): LayerEditorSelection {
  return { layerIds, primaryLayerId: layerIds.at(-1) ?? null };
}

function renderHost(
  initialSelection: LayerEditorSelection,
  initialHistory: LayerEditorHistoryState = createLayerEditorHistory(document),
  readOnly = false,
) {
  const { result } = renderHook(() => {
    const [history, setHistory] = useState(initialHistory);
    const [selection, setSelection] = useState(initialSelection);
    const controller = useLayerEditorController({
      document: history.present,
      history,
      onHistoryChange: setHistory,
      onSelectionChange: setSelection,
      readOnly,
      selection,
    });
    return { controller, history, selection };
  });

  return {
    host: () => result.current,
    run: (command: (controller: (typeof result.current)["controller"]) => void) =>
      act(() => command(result.current.controller)),
    layerIds: () => result.current.history.present.layers.map((layer) => layer.id),
  };
}

afterEach(() => {
  cleanup();
});

describe("useLayerEditorController undo and redo", () => {
  test("undoing a removal selects the restored layer again", () => {
    const { host, layerIds, run } = renderHost(select("photo"));

    run((controller) => controller.removeSelectedLayers());
    expect(layerIds()).toEqual(["title", "frame"]);
    expect(host().selection).toEqual(select("frame"));

    run((controller) => controller.undo());
    expect(layerIds()).toEqual(["title", "photo", "frame"]);
    expect(host().selection).toEqual(select("photo"));

    run((controller) => controller.redo());
    expect(layerIds()).toEqual(["title", "frame"]);
    expect(host().selection).toEqual(select("frame"));
  });

  test("redoing a duplicate selects the copy again, whatever is selected at that moment", () => {
    const { host, layerIds, run } = renderHost(select("photo"));

    run((controller) => controller.duplicateSelectedLayers());
    expect(layerIds()).toContain("photo-copy");
    expect(host().selection).toEqual(select("photo-copy"));

    run((controller) => controller.undo());
    expect(layerIds()).not.toContain("photo-copy");
    expect(host().selection).toEqual(select("photo"));

    run((controller) => controller.selectLayer("title"));
    run((controller) => controller.redo());
    expect(layerIds()).toContain("photo-copy");
    expect(host().selection).toEqual(select("photo-copy"));
  });

  test("undo restores the selection the edit was made with, not the current one", () => {
    const { host, run } = renderHost(select("photo"));

    run((controller) => controller.renameLayer("photo", "Portrait"));
    run((controller) => controller.selectLayer("title"));
    run((controller) => controller.undo());

    expect(host().history.present.layers[1]?.label).toBe("Photo");
    expect(host().selection).toEqual(select("photo"));
  });

  test("selecting alone makes no history entry", () => {
    const { host, run } = renderHost(select("photo"));
    const history = host().history;

    run((controller) => controller.selectLayer("title"));
    run((controller) => controller.selectLayers(["photo", "frame"]));
    run((controller) => controller.clearSelection());

    expect(host().history).toBe(history);
    expect(host().controller.canUndo).toBe(false);
  });

  test("a selection change between two edits belongs to the later edit", () => {
    const { host, run } = renderHost(select("photo"));

    run((controller) => controller.toggleLayerVisibility("photo"));
    run((controller) => controller.selectLayer("title"));
    run((controller) => controller.toggleLayerVisibility("title"));
    expect(host().history.past).toHaveLength(2);

    run((controller) => controller.undo());
    expect(host().selection).toEqual(select("title"));
    run((controller) => controller.undo());
    expect(host().selection).toEqual(select("photo"));

    run((controller) => controller.redo());
    expect(host().selection).toEqual(select("photo"));
    run((controller) => controller.redo());
    expect(host().selection).toEqual(select("title"));
  });

  test("a command on several layers is one entry and restores them all", () => {
    const { host, layerIds, run } = renderHost({
      layerIds: ["title", "frame"],
      primaryLayerId: "frame",
    });

    run((controller) => controller.removeSelectedLayers());
    expect(layerIds()).toEqual(["photo"]);
    expect(host().history.past).toHaveLength(1);
    expect(host().selection).toEqual(select("photo"));

    run((controller) => controller.undo());
    expect(layerIds()).toEqual(["title", "photo", "frame"]);
    expect(host().selection).toEqual({ layerIds: ["title", "frame"], primaryLayerId: "frame" });
    expect(host().controller.canUndo).toBe(false);
  });

  test("grouping and ungrouping restore the selected group with the layers", () => {
    const { host, run } = renderHost(select("title", "photo"));

    run((controller) => controller.groupSelectedLayers());
    const groupId = host().history.present.groups?.[0]?.id;
    expect(groupId).toBeDefined();
    expect(host().selection).toEqual({ ...select("title", "photo"), groupIds: [groupId] });

    run((controller) => controller.undo());
    expect(host().history.present.groups ?? []).toEqual([]);
    expect(host().selection).toEqual(select("title", "photo"));

    run((controller) => controller.clearSelection());
    run((controller) => controller.redo());
    expect(host().selection).toEqual({ ...select("title", "photo"), groupIds: [groupId] });
  });

  test("a document committed by the host records the selection passed with it", () => {
    const { host, run } = renderHost(select("photo"));
    const sticker = { id: "sticker", kind: "shape", label: "Sticker" };

    run((controller) =>
      controller.commitDocument(addLayerEditorLayer(document, sticker), select("sticker")),
    );
    expect(host().selection).toEqual(select("sticker"));

    run((controller) => controller.undo());
    expect(host().selection).toEqual(select("photo"));
    run((controller) => controller.redo());
    expect(host().selection).toEqual(select("sticker"));
  });

  test("restored selections are pruned to the restored document", () => {
    // A host may record ids of its own. Only those in the restored document are selected.
    const renamed = updateLayerEditorLayer(document, "photo", { label: "Portrait" });
    const committed = commitLayerEditorHistory(createLayerEditorHistory(document), renamed, {
      selectionBefore: { layerIds: ["photo", "gone"], groupIds: ["gone"], primaryLayerId: "gone" },
      selectionAfter: select("missing", "title"),
    });
    const { host, run } = renderHost(select("frame"), committed);

    run((controller) => controller.undo());
    expect(host().selection).toEqual(select("photo"));

    run((controller) => controller.redo());
    expect(host().selection).toEqual(select("title"));
  });

  test("a read-only controller restores nothing", () => {
    const committed = commitLayerEditorHistory(
      createLayerEditorHistory(document),
      updateLayerEditorLayer(document, "photo", { label: "Portrait" }),
      { selectionBefore: select("photo") },
    );
    const { host, run } = renderHost(select("frame"), committed, true);

    run((controller) => controller.undo());

    expect(host().history).toBe(committed);
    expect(host().selection).toEqual(select("frame"));
  });
});
