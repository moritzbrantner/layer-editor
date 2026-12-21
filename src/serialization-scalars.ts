import { requireEditorString } from "@moenarch/editor-core";

import { layerEditorBlendModes, type LayerEditorBlendMode } from "./types";
import { throwParseError } from "./serialization-errors";

export function optionalBlendMode(input: unknown, path: string): LayerEditorBlendMode | undefined {
  if (input === undefined) {
    return undefined;
  }

  const value = requireEditorString(input, path);
  if (!layerEditorBlendModes.includes(value as LayerEditorBlendMode)) {
    throwParseError("invalid-document", path, "Expected layer blend mode.");
  }

  return value as LayerEditorBlendMode;
}
