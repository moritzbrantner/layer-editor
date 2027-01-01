/**
 * Editor-family conformance (#34, editor-core#3): runs `checkEditorConformanceSuite` from
 * `@moenarch/editor-core/conformance` against Layer Editor's public entry points
 * (`@moritzbrantner/layer-editor/core`, `/history`, `/serialization`, `/react`).
 *
 * Every capability the suite offers is either adapted below or listed in
 * `notApplicableCapabilities` with the reason it is not adapted. Layer semantics stay in this
 * repository; the adapter only maps layer commands onto the suite's generic mechanics.
 */
import {
  checkEditorConformanceSuite,
  type EditorConformanceImportDiagnostic,
  type EditorConformanceSuite,
} from "@moenarch/editor-core/conformance";
import {
  addLayerEditorLayer,
  createLayerEditorUniqueId,
  duplicateLayerEditorLayers,
  groupLayerEditorLayers,
  LayerEditorDocumentValidationError,
  moveLayerEditorLayerRelativeTo,
  moveLayerEditorLayerToGroup,
  normalizeLayerEditorDocument,
  normalizeLayerEditorSelection,
  removeLayerEditorLayers,
  setLayerEditorLayerVisibility,
  translateLayerEditorLayers,
  updateLayerEditorGroup,
  updateLayerEditorLayer,
  type LayerEditorDocument,
  type LayerEditorGroup,
  type LayerEditorLayer,
  type LayerEditorSelection,
} from "@moritzbrantner/layer-editor/core";
import {
  createLayerEditorHistory,
  type LayerEditorHistoryState,
} from "@moritzbrantner/layer-editor/history";
import {
  LayerEditorPanel,
  useLayerEditorController,
  type LayerEditorController,
} from "@moritzbrantner/layer-editor/react";
import {
  currentLayerEditorSchemaVersion,
  LayerEditorParseError,
  layerEditorDocumentFormat,
  parseLayerEditorDocument,
  serializeLayerEditorDocument,
} from "@moritzbrantner/layer-editor/serialization";
import { act, cleanup, fireEvent, render, renderHook, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

type Document = LayerEditorDocument;
/** What a host keeps for an editor with undo: the history and the selection beside it. */
type Editor = {
  history: LayerEditorHistoryState;
  selection: LayerEditorSelection;
};

type Action =
  | { type: "add-layer"; layer: LayerEditorLayer }
  | { type: "select"; selection: LayerEditorSelection }
  | { type: "rename"; layerId: string; label: string }
  | { type: "translate"; layerIds: string[]; delta: { x: number; y: number } }
  | { type: "toggle-visibility"; layerId: string }
  | { type: "move-up"; layerId: string }
  | { type: "move-to-group"; layerId: string; groupId: string }
  | { type: "toggle-group-locked"; groupId: string }
  | { type: "group"; group: LayerEditorGroup }
  | { type: "duplicate"; layerIds: string[] }
  | { type: "remove"; layerIds: string[] };

function normalized(document: Document): Document {
  return normalizeLayerEditorDocument(document);
}

/**
 * The controller, history and imports only ever hold normalized documents, so the suite starts
 * from one. Opaque layer, group and source data ride along through every action.
 */
function createDocument(): Document {
  return normalized({
    layers: [
      {
        id: "background",
        kind: "image",
        label: "Background",
        sourceId: "photo",
        bounds: { x: 0, y: 0, width: 400, height: 300 },
        data: { plugin: { opaque: [1, "two", null] } },
      },
      { id: "mask", kind: "mask", label: "Mask", opacity: 0.5, parentGroupId: "content" },
      {
        id: "labels",
        kind: "text",
        label: "Labels",
        bounds: { x: 20, y: 20, width: 120, height: 40, rotation: 15 },
        style: { fill: "#ffffff" },
      },
      { id: "overlay", kind: "shape", label: "Overlay", blendMode: "multiply" },
    ],
    groups: [{ id: "content", label: "Content", layerIds: ["mask"], data: { color: "teal" } }],
    sources: [{ id: "photo", kind: "image", label: "Photo", data: { url: "/photo.png" } }],
  });
}

/** Every action targets the initial document, so each also runs on its own (read-only check). */
const actions: readonly Action[] = [
  {
    type: "add-layer",
    layer: {
      id: "sticker",
      kind: "shape",
      label: "Sticker",
      bounds: { x: 200, y: 100, width: 50, height: 50 },
    },
  },
  { type: "select", selection: { layerIds: ["labels"], primaryLayerId: "labels" } },
  { type: "rename", layerId: "labels", label: "Captions" },
  { type: "translate", layerIds: ["background", "labels"], delta: { x: 10, y: -5 } },
  { type: "toggle-visibility", layerId: "overlay" },
  { type: "move-up", layerId: "labels" },
  { type: "move-to-group", layerId: "overlay", groupId: "content" },
  { type: "toggle-group-locked", groupId: "content" },
  { type: "group", group: { id: "pair", label: "Pair", layerIds: ["background", "labels"] } },
  { type: "duplicate", layerIds: ["mask"] },
  { type: "remove", layerIds: ["overlay"] },
];

/** The id the controller's duplicate command gives each copy (`<id>-copy`, made unique). */
function duplicateWithControllerIds(document: Document, layerIds: readonly string[]) {
  return duplicateLayerEditorLayers(document, layerIds, {
    createId: (layerId, existingIds) => createLayerEditorUniqueId(`${layerId}-copy`, existingIds),
  });
}

function findLayer(document: Document, layerId: string) {
  return document.layers.find((layer) => layer.id === layerId)!;
}

/** Applies an action through the layer operations the controller commits. */
function apply(document: Document, action: Action): Document {
  switch (action.type) {
    case "add-layer":
      return addLayerEditorLayer(document, action.layer);
    case "select":
      // Selection is editor state, never part of the Layer Editor Document.
      return document;
    case "rename":
      return updateLayerEditorLayer(document, action.layerId, { label: action.label });
    case "translate":
      return translateLayerEditorLayers(document, action.layerIds, action.delta);
    case "toggle-visibility":
      return setLayerEditorLayerVisibility(
        document,
        action.layerId,
        !(findLayer(document, action.layerId).visible ?? true),
      );
    case "move-up": {
      // "Up" is one place up in the panel's list, where grouped layers are not next to ungrouped ones.
      const ungrouped = document.layers.filter(
        (layer) => !document.groups?.some((group) => group.layerIds.includes(layer.id)),
      );
      const index = ungrouped.findIndex((layer) => layer.id === action.layerId);
      return moveLayerEditorLayerRelativeTo(
        document,
        action.layerId,
        ungrouped[index - 1]!.id,
        "before",
      );
    }
    case "move-to-group":
      return moveLayerEditorLayerToGroup(document, action.layerId, action.groupId);
    case "toggle-group-locked": {
      const group = document.groups?.find((candidate) => candidate.id === action.groupId);
      return updateLayerEditorGroup(document, action.groupId, {
        locked: !(group?.locked ?? false),
      });
    }
    case "group":
      return groupLayerEditorLayers(document, action.group);
    case "duplicate":
      return duplicateWithControllerIds(document, action.layerIds);
    case "remove":
      return removeLayerEditorLayers(document, action.layerIds);
  }
}

const customDataCases = [
  {
    name: "opaque layer, group and source data and style",
    document: normalized({
      layers: [
        {
          id: "plugin",
          kind: "x-vendor/plugin",
          label: "Plugin layer",
          parentGroupId: "group",
          sourceId: "feed",
          style: { filters: [{ kind: "blur", radius: 2 }], vars: { "--tint": null } },
          data: {
            unknownPlugin: { version: 3, settings: { nested: [{ deep: true }, null, "ü"] } },
            emptyObject: {},
            emptyArray: [],
            zero: 0,
            negative: -1.5,
          },
        },
      ],
      groups: [
        {
          id: "group",
          label: "Group",
          layerIds: ["plugin"],
          data: { "x-vendor": { trace: ["a", "b"] } },
        },
      ],
      sources: [{ id: "feed", kind: "x-vendor/feed", data: { endpoint: { retries: 0 } } }],
      viewport: { x: -40, y: 12.5, zoom: 1.25 },
    }),
  },
];

function documentFileText(document: unknown) {
  return JSON.stringify(serializeLayerEditorDocument(document as Document));
}

function parseDocumentFile(text: string): Document {
  return parseLayerEditorDocument(JSON.parse(text));
}

function envelopeText(document: unknown, overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    format: layerEditorDocumentFormat,
    schemaVersion: currentLayerEditorSchemaVersion,
    document,
    ...overrides,
  });
}

/** The document-file import boundary: a rejected file leaves the open document untouched. */
function attemptDocumentImport(document: Document, text: string) {
  try {
    return { document: parseDocumentFile(text), diagnostics: [] };
  } catch (error) {
    let diagnostics: EditorConformanceImportDiagnostic[];
    if (error instanceof LayerEditorParseError) {
      diagnostics = error.issues.map(({ message, path }) => ({ message, path }));
    } else if (error instanceof LayerEditorDocumentValidationError) {
      diagnostics = error.diagnostics.map(({ message, path }) => ({ message, path }));
    } else {
      diagnostics = [{ message: error instanceof Error ? error.message : String(error) }];
    }
    return { document, diagnostics };
  }
}

/**
 * Runs one suite action as the registered command of the public `useLayerEditorController`,
 * returning the document it emits (or the input when it emits none). Selection changes go to
 * `onSelectionChange`, as in a controlled panel.
 */
function executeControllerCommand(document: Document, action: Action, readOnly: boolean): Document {
  let emitted: Document | undefined;
  const { result, unmount } = renderHook(() =>
    useLayerEditorController({
      document,
      readOnly,
      onDocumentChange: (next) => {
        emitted = next;
      },
      onSelectionChange: () => {},
    }),
  );
  runControllerCommand((command) => act(() => command(result.current)), action);
  unmount();
  return emitted ?? document;
}

/** The registered controller command for each suite action. */
function runControllerCommand(
  run: (command: (controller: LayerEditorController) => void) => void,
  action: Action,
) {
  switch (action.type) {
    case "add-layer":
      run((controller) => controller.addLayer(action.layer));
      break;
    case "select":
      run((controller) =>
        controller.selectLayers(action.selection.layerIds, action.selection.primaryLayerId),
      );
      break;
    case "rename":
      run((controller) => controller.renameLayer(action.layerId, action.label));
      break;
    case "translate":
      // Canvas transforms are host gestures; hosts commit their result through the controller.
      run((controller) =>
        controller.commitDocument(
          translateLayerEditorLayers(controller.document, action.layerIds, action.delta),
        ),
      );
      break;
    case "toggle-visibility":
      run((controller) => controller.toggleLayerVisibility(action.layerId));
      break;
    case "move-up":
      run((controller) => controller.moveLayer(action.layerId, "up"));
      break;
    case "move-to-group":
      run((controller) => controller.moveLayerToGroup(action.layerId, action.groupId));
      break;
    case "toggle-group-locked":
      run((controller) => controller.toggleGroupLocked(action.groupId));
      break;
    case "group":
      run((controller) => controller.addGroup(action.group));
      break;
    case "duplicate":
      run((controller) => controller.duplicateLayers(action.layerIds));
      break;
    case "remove":
      run((controller) => controller.removeLayers(action.layerIds));
      break;
  }
}

/**
 * Binds `useLayerEditorController` to the host's history and selection (the wiring that enables
 * undo and redo), runs commands on it, and returns what the controller reported to the host.
 */
function onHistoryController(
  editor: Editor,
  commands: (run: (command: (controller: LayerEditorController) => void) => void) => void,
): Editor {
  let latest = editor;
  const { result, unmount } = renderHook(() =>
    useLayerEditorController({
      document: editor.history.present,
      history: editor.history,
      selection: editor.selection,
      onHistoryChange: (history) => {
        latest = { ...latest, history };
      },
      onSelectionChange: (selection) => {
        latest = { ...latest, selection };
      },
    }),
  );
  commands((command) => act(() => command(result.current)));
  unmount();
  return latest;
}

function createDataTransfer() {
  const data = new Map<string, string>();
  return {
    effectAllowed: "none",
    getData: vi.fn((key: string) => data.get(key) ?? ""),
    setData: vi.fn((key: string, value: string) => data.set(key, value)),
  } as unknown as DataTransfer;
}

/**
 * Renders `LayerEditorPanel` bound to the host's history and selection (the wiring that enables
 * undo and redo), runs a gesture on it, and returns what the panel last reported.
 */
function onHistoryPanel(editor: Editor, gesture: (panel: HTMLElement) => void): Editor {
  let latest = editor;
  const { container, unmount } = render(
    <LayerEditorPanel
      document={editor.history.present}
      history={editor.history}
      selection={editor.selection}
      onHistoryChange={(history) => {
        latest = { ...latest, history };
      }}
      onSelectionChange={(selection) => {
        latest = { ...latest, selection };
      }}
    />,
  );
  gesture(container);
  unmount();
  return latest;
}

function layerRow(panel: HTMLElement, label: string) {
  return within(panel).getByText(label).closest<HTMLElement>('[role="treeitem"]')!;
}

const suite: EditorConformanceSuite<
  Document,
  Action,
  Editor,
  string,
  never,
  LayerEditorSelection,
  string
> = {
  createDocument,
  actions,
  apply,
  normalization: { normalize: normalized },
  // `/history` is the undo stack the controller commits to. Each action runs as its controller
  // command, and undo and redo restore the selection along with the document (#110).
  history: {
    // A non-empty starting selection keeps the selection check from passing vacuously.
    create: (document) => ({
      history: createLayerEditorHistory(document),
      selection: { layerIds: ["overlay"], primaryLayerId: "overlay" },
    }),
    apply: (editor, action) =>
      onHistoryController(editor, (run) => runControllerCommand(run, action)),
    undo: (editor) => onHistoryController(editor, (run) => run((controller) => controller.undo())),
    redo: (editor) => onHistoryController(editor, (run) => run((controller) => controller.redo())),
    getDocument: (editor) => editor.history.present,
    // The controller shows the host's selection pruned to the document it shows.
    getSelection: (editor) =>
      normalizeLayerEditorSelection(editor.history.present, editor.selection),
  },
  // Export / import of a document file (the versioned envelope).
  serialization: {
    serialize: documentFileText,
    parse: parseDocumentFile,
    cases: customDataCases,
  },
  /**
   * Schema version 1 files are upgraded by the built-in migration. `migrate` re-exports a legacy
   * file at the current schema version, as saving an opened legacy file does.
   */
  migration: {
    migrate: (text) => documentFileText(parseDocumentFile(text)),
    parse: parseDocumentFile,
    cases: [
      {
        name: "schema v1 file with sparse layer and group fields",
        input: envelopeText(
          {
            layers: [
              { id: "layer", kind: "shape", label: "Layer", parentGroupId: "group" },
              { id: "loose", kind: "text", label: "Loose", visible: false },
            ],
            groups: [{ id: "group", label: "Group", layerIds: ["layer"] }],
          },
          { schemaVersion: 1 },
        ),
        expectedDocument: {
          layers: [
            {
              id: "layer",
              kind: "shape",
              label: "Layer",
              parentGroupId: "group",
              blendMode: "normal",
              locked: false,
              opacity: 1,
              visible: true,
            },
            {
              id: "loose",
              kind: "text",
              label: "Loose",
              blendMode: "normal",
              locked: false,
              opacity: 1,
              visible: false,
            },
          ],
          groups: [
            {
              id: "group",
              label: "Group",
              layerIds: ["layer"],
              blendMode: "normal",
              locked: false,
              opacity: 1,
              visible: true,
            },
          ],
          viewport: { x: 0, y: 0, zoom: 1 },
        },
      },
      {
        name: "schema v1 file keeps opaque data, style, sources and viewport",
        input: envelopeText(
          {
            layers: [
              {
                id: "layer",
                kind: "x-vendor/plugin",
                label: "Layer",
                sourceId: "feed",
                style: { fill: "#000000" },
                data: { nested: { list: [1, null, "x"] } },
              },
            ],
            sources: [{ id: "feed", kind: "geojson", data: { url: "/data.json" } }],
            viewport: { x: 5, y: -5, zoom: 2 },
          },
          { schemaVersion: 1 },
        ),
        expectedDocument: {
          layers: [
            {
              id: "layer",
              kind: "x-vendor/plugin",
              label: "Layer",
              sourceId: "feed",
              style: { fill: "#000000" },
              data: { nested: { list: [1, null, "x"] } },
              blendMode: "normal",
              locked: false,
              opacity: 1,
              visible: true,
            },
          ],
          sources: [{ id: "feed", kind: "geojson", data: { url: "/data.json" } }],
          viewport: { x: 5, y: -5, zoom: 2 },
        },
      },
    ],
  },
  invalidImports: {
    cases: [
      { name: "malformed JSON", input: "{ not json" },
      { name: "not an object", input: JSON.stringify(["layers"]) },
      {
        name: "unsupported future schema version",
        input: envelopeText(createDocument(), {
          schemaVersion: currentLayerEditorSchemaVersion + 1,
        }),
      },
      {
        name: "non-numeric schema version",
        input: envelopeText(createDocument(), { schemaVersion: "2" }),
      },
      {
        name: "envelope without a document object",
        input: envelopeText(null),
      },
      {
        name: "layer without an id",
        input: envelopeText({ layers: [{ kind: "shape", label: "No id" }] }),
      },
      {
        name: "duplicate layer ids",
        input: envelopeText({
          layers: [
            { id: "a", kind: "shape", label: "A" },
            { id: "a", kind: "shape", label: "A again" },
          ],
        }),
      },
      {
        name: "layer in a missing group",
        input: envelopeText({
          layers: [{ id: "a", kind: "shape", label: "A", parentGroupId: "missing" }],
        }),
      },
      {
        name: "layer referencing a missing source",
        input: envelopeText({
          layers: [{ id: "a", kind: "image", label: "A", sourceId: "missing" }],
        }),
      },
    ],
    attempt: attemptDocumentImport,
  },
  // Each suite action runs as the registered controller command on a read-only controller.
  readOnly: {
    execute: (document, action) => executeControllerCommand(document, action, true),
  },
  /**
   * The panel's layer drag-and-drop and inline rename are Layer Editor's own gestures, so they run
   * on a rendered `LayerEditorPanel` wired to the history. Layer Editor has no resize gesture:
   * geometry gestures belong to the host canvas.
   */
  interactions: {
    cancelled: [
      {
        name: "layer drag ended without a drop",
        cancel: (editor) =>
          onHistoryPanel(editor, (panel) => {
            const dataTransfer = createDataTransfer();
            fireEvent.dragStart(layerRow(panel, "Sticker"), { dataTransfer });
            fireEvent.dragOver(layerRow(panel, "Mask"), { clientY: 1, dataTransfer });
            fireEvent.dragEnd(layerRow(panel, "Sticker"), { dataTransfer });
          }),
      },
      {
        name: "layer dropped back onto itself",
        cancel: (editor) =>
          onHistoryPanel(editor, (panel) => {
            const dataTransfer = createDataTransfer();
            fireEvent.dragStart(layerRow(panel, "Sticker"), { dataTransfer });
            fireEvent.dragOver(layerRow(panel, "Sticker"), { clientY: 1, dataTransfer });
            fireEvent.drop(layerRow(panel, "Sticker"), { dataTransfer });
            fireEvent.dragEnd(layerRow(panel, "Sticker"), { dataTransfer });
          }),
      },
      {
        name: "inline rename cancelled with Escape",
        cancel: (editor) =>
          onHistoryPanel(editor, (panel) => {
            const row = layerRow(panel, "Sticker");
            act(() => row.focus());
            fireEvent.keyDown(row, { key: "F2" });
            const input = within(panel).getByRole("textbox", { name: "Rename Sticker" });
            fireEvent.change(input, { target: { value: "Discarded" } });
            fireEvent.keyDown(input, { key: "Escape" });
          }),
      },
    ],
  },
};

/**
 * Capabilities without an adapter, and why. Adding one of these adapters means removing it here.
 */
const notApplicableCapabilities = {
  persistence:
    "Layer Editor has no persistence API: hosts own storage and save the document file " +
    "(serializeLayerEditorDocument), which the serialization adapter already covers.",
  dirtyState:
    "Layer Editor has no dirty/saved state or markSaved API; save status is host-owned. " +
    "Adapting `canUndo` or history length would invent a dirty flag the package does not have.",
} as const;

afterEach(() => {
  cleanup();
});

describe("editor-core conformance", () => {
  test("Layer Editor passes the editor-family conformance suite", () => {
    const result = checkEditorConformanceSuite(suite);
    expect(result.issues).toEqual([]);
    expect(result.ok).toBe(true);
  });

  test("records every capability it does not adapt", () => {
    expect(suite.history?.getSelection).toBeDefined();
    expect(suite.persistence).toBeUndefined();
    expect(suite.dirtyState).toBeUndefined();
    for (const reason of Object.values(notApplicableCapabilities)) {
      expect(reason.length).toBeGreaterThan(0);
    }
  });

  test("the conformance adapter detects undo and redo that leave the selection alone", () => {
    // Guards against a vacuous selection check: keeping the current selection, pruned to the
    // restored document, is what undo and redo did before #110.
    const history = suite.history!;
    const keepSelection = (editor: Editor, restored: Editor): Editor => ({
      ...restored,
      selection: normalizeLayerEditorSelection(restored.history.present, editor.selection),
    });
    const result = checkEditorConformanceSuite({
      ...suite,
      history: {
        ...history,
        undo: (editor) => keepSelection(editor, history.undo(editor)),
        redo: (editor) => keepSelection(editor, history.redo(editor)),
      },
    });

    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          capability: "history",
          message: expect.stringContaining("initial selection"),
        }),
      ]),
    );
  });

  test("the read-only adapter reaches commands that do edit when the controller is writable", () => {
    // Guards against a vacuous read-only check: the same commands must change the document.
    for (const action of actions.filter((candidate) => candidate.type !== "select")) {
      const document = createDocument();
      expect(executeControllerCommand(document, action, false), action.type).not.toEqual(document);
    }
  });

  test("the writable controller commands match the transitions the suite applies", () => {
    for (const action of actions) {
      const document = createDocument();
      expect(normalized(executeControllerCommand(document, action, false)), action.type).toEqual(
        normalized(apply(document, action)),
      );
    }
  });

  test("the migration adapter re-exports legacy files at the current schema version", () => {
    for (const migrationCase of suite.migration!.cases) {
      expect(JSON.parse(migrationCase.input).schemaVersion).toBe(1);
      expect(JSON.parse(suite.migration!.migrate(migrationCase.input)).schemaVersion).toBe(
        currentLayerEditorSchemaVersion,
      );
    }
  });

  test("the conformance adapter detects a gesture that enters history", () => {
    // Guards against a vacuous interaction check: completing the same drag must be reported.
    const result = checkEditorConformanceSuite({
      ...suite,
      interactions: {
        cancelled: [
          {
            name: "completed layer drag",
            cancel: (editor) =>
              onHistoryPanel(editor, (panel) => {
                const dataTransfer = createDataTransfer();
                const target = layerRow(panel, "Captions");
                vi.spyOn(target, "getBoundingClientRect").mockReturnValue(
                  new DOMRect(0, 0, 100, 40),
                );
                fireEvent.dragStart(layerRow(panel, "Sticker"), { dataTransfer });
                fireEvent.dragOver(target, { clientY: 1, dataTransfer });
                fireEvent.drop(target, { dataTransfer });
              }),
          },
        ],
      },
    });
    expect(result.issues.map((issue) => issue.capability)).toContain("interaction");
  });
});
