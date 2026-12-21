import {
  EditorJsonParseError,
  joinEditorParsePath as withPath,
  readOptionalEditorInput,
  requireEditorBoolean,
  requireEditorFiniteNumber,
  requireEditorString,
  requireEditorStringArray,
} from "@moenarch/editor-core";

import { isRecord } from "./document-guards";
import { validateLayerEditorDocument } from "./document-validation";
import { normalizeLayerEditorParseError, throwParseError } from "./serialization-errors";
import { optionalBlendMode } from "./serialization-scalars";
import type { LayerEditorDocument } from "./types";

export function readValidatedLayerEditorDocument(input: unknown, path = ""): LayerEditorDocument {
  const document = readLayerEditorDocumentInput(input, path);
  const diagnostics = validateLayerEditorDocument(document);

  if (diagnostics.length > 0) {
    throw new EditorJsonParseError(
      diagnostics.map((diagnostic) => ({
        message: diagnostic.message,
        path: diagnostic.path,
      })),
    );
  }

  return document;
}

export function readLayerEditorDocumentInput(input: unknown, path: string): LayerEditorDocument {
  // Direct reads and adapter reads also expose Layer Editor's diagnostic contract.
  try {
    return readDocumentFields(input, path);
  } catch (error) {
    throw normalizeLayerEditorParseError(error);
  }
}

function readDocumentFields(maybeSerialized: unknown, path: string): LayerEditorDocument {
  if (!isRecord(maybeSerialized)) {
    throwParseError("invalid-document", path, "Expected document object.");
  }

  if (!Array.isArray(maybeSerialized.layers)) {
    throwParseError("invalid-document", withPath(path, "layers"), "Expected layers array.");
  }

  const document: LayerEditorDocument = {
    layers: maybeSerialized.layers.map((layer, index) =>
      readLayer(layer, withPath(path, `layers[${index}]`)),
    ),
    groups: Array.isArray(maybeSerialized.groups)
      ? maybeSerialized.groups.map((group, index) =>
          readGroup(group, withPath(path, `groups[${index}]`)),
        )
      : undefined,
    sources: Array.isArray(maybeSerialized.sources)
      ? maybeSerialized.sources.map((source, index) =>
          readSource(source, withPath(path, `sources[${index}]`)),
        )
      : undefined,
    viewport:
      maybeSerialized.viewport === undefined
        ? undefined
        : readViewport(maybeSerialized.viewport, withPath(path, "viewport")),
  };

  return document;
}

function readLayer(input: unknown, path: string) {
  if (!isRecord(input)) {
    throwParseError("invalid-document", path, "Expected layer object.");
  }

  return {
    id: requireEditorString(input.id, withPath(path, "id")),
    label: requireEditorString(input.label, withPath(path, "label")),
    kind: requireEditorString(input.kind, withPath(path, "kind")),
    blendMode: optionalBlendMode(input.blendMode, withPath(path, "blendMode")),
    bounds:
      input.bounds === undefined ? undefined : readBounds(input.bounds, withPath(path, "bounds")),
    data: isRecord(input.data) ? input.data : undefined,
    locked: readOptionalEditorInput(input.locked, withPath(path, "locked"), requireEditorBoolean),
    opacity: readOptionalEditorInput(
      input.opacity,
      withPath(path, "opacity"),
      requireEditorFiniteNumber,
    ),
    parentGroupId: readOptionalEditorInput(
      input.parentGroupId,
      withPath(path, "parentGroupId"),
      requireEditorString,
    ),
    sourceId: readOptionalEditorInput(
      input.sourceId,
      withPath(path, "sourceId"),
      requireEditorString,
    ),
    style: isRecord(input.style) ? input.style : undefined,
    visible: readOptionalEditorInput(
      input.visible,
      withPath(path, "visible"),
      requireEditorBoolean,
    ),
  };
}

function readGroup(input: unknown, path: string) {
  if (!isRecord(input)) {
    throwParseError("invalid-document", path, "Expected group object.");
  }

  return {
    id: requireEditorString(input.id, withPath(path, "id")),
    label: requireEditorString(input.label, withPath(path, "label")),
    layerIds: requireEditorStringArray(input.layerIds, withPath(path, "layerIds")),
    blendMode: optionalBlendMode(input.blendMode, withPath(path, "blendMode")),
    collapsed: readOptionalEditorInput(
      input.collapsed,
      withPath(path, "collapsed"),
      requireEditorBoolean,
    ),
    data: isRecord(input.data) ? input.data : undefined,
    locked: readOptionalEditorInput(input.locked, withPath(path, "locked"), requireEditorBoolean),
    opacity: readOptionalEditorInput(
      input.opacity,
      withPath(path, "opacity"),
      requireEditorFiniteNumber,
    ),
    visible: readOptionalEditorInput(
      input.visible,
      withPath(path, "visible"),
      requireEditorBoolean,
    ),
  };
}

function readSource(input: unknown, path: string) {
  if (!isRecord(input)) {
    throwParseError("invalid-document", path, "Expected source object.");
  }

  return {
    id: requireEditorString(input.id, withPath(path, "id")),
    kind: requireEditorString(input.kind, withPath(path, "kind")),
    data: isRecord(input.data) ? input.data : undefined,
    label: readOptionalEditorInput(input.label, withPath(path, "label"), requireEditorString),
  };
}

function readBounds(input: unknown, path: string) {
  if (!isRecord(input)) {
    throwParseError("invalid-document", path, "Expected bounds object.");
  }

  return {
    x: requireEditorFiniteNumber(input.x, withPath(path, "x")),
    y: requireEditorFiniteNumber(input.y, withPath(path, "y")),
    width: requireEditorFiniteNumber(input.width, withPath(path, "width")),
    height: requireEditorFiniteNumber(input.height, withPath(path, "height")),
    rotation: readOptionalEditorInput(
      input.rotation,
      withPath(path, "rotation"),
      requireEditorFiniteNumber,
    ),
  };
}

function readViewport(input: unknown, path: string) {
  if (!isRecord(input)) {
    throwParseError("invalid-document", path, "Expected viewport object.");
  }

  return {
    x: requireEditorFiniteNumber(input.x, withPath(path, "x")),
    y: requireEditorFiniteNumber(input.y, withPath(path, "y")),
    zoom: requireEditorFiniteNumber(input.zoom, withPath(path, "zoom")),
  };
}
