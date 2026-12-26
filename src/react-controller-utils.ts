import {
  addLayerEditorLayer,
  moveLayerEditorLayerRelativeTo,
  type LayerEditorDocument,
  type LayerEditorLayer,
  type LayerEditorSelection,
} from "./core";

export function nearestSurvivingLayerSelection<
  TLayerData = Record<string, unknown>,
  TGroupData = Record<string, unknown>,
  TSourceData = Record<string, unknown>,
>(
  previousDocument: LayerEditorDocument<TLayerData, TGroupData, TSourceData>,
  nextDocument: LayerEditorDocument<TLayerData, TGroupData, TSourceData>,
  removedLayerIds: readonly string[],
): LayerEditorSelection {
  const removedLayerIdSet = new Set(removedLayerIds);
  const firstRemovedIndex = previousDocument.layers.findIndex((layer) =>
    removedLayerIdSet.has(layer.id),
  );

  const fallbackLayer =
    nextDocument.layers[Math.min(Math.max(firstRemovedIndex, 0), nextDocument.layers.length - 1)] ??
    null;

  return {
    layerIds: fallbackLayer ? [fallbackLayer.id] : [],
    primaryLayerId: fallbackLayer?.id ?? null,
  };
}

/**
 * The layer listed directly above or below this one: a neighbor in its group, or among the layers
 * outside groups. The panel lists groups by their own `layerIds`, so an index in `document.layers`
 * does not say what is next to a layer.
 */
export function getListedLayerNeighbor<TLayerData, TGroupData, TSourceData>(
  document: LayerEditorDocument<TLayerData, TGroupData, TSourceData>,
  layerId: string,
  direction: "down" | "up",
): string | null {
  const groups = document.groups ?? [];
  const group = groups.find((item) => item.layerIds.includes(layerId));
  const siblingIds = group
    ? group.layerIds
    : document.layers
        .map((layer) => layer.id)
        .filter((id) => !groups.some((item) => item.layerIds.includes(id)));
  const index = siblingIds.indexOf(layerId);
  if (index < 0) {
    return null;
  }

  return siblingIds[direction === "up" ? index - 1 : index + 1] ?? null;
}

/** Adds a layer directly above the primary selected layer, or on top when nothing is selected. */
export function insertLayerAboveSelection<TLayerData, TGroupData, TSourceData>(
  document: LayerEditorDocument<TLayerData, TGroupData, TSourceData>,
  layer: LayerEditorLayer<TLayerData>,
  selection: LayerEditorSelection,
) {
  const added = addLayerEditorLayer(document, layer);
  const targetLayerId = selection.primaryLayerId ?? document.layers[0]?.id;
  if (!targetLayerId || layer.parentGroupId) {
    return added;
  }

  return moveLayerEditorLayerRelativeTo(added, layer.id, targetLayerId, "before");
}
