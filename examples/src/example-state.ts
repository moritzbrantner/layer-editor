import { createLayerEditorUniqueId } from "@moritzbrantner/layer-editor";

import { createGeoJsonDocument, spareAreas } from "./geojson-document";
import { createImageDocument, createSampleImageDataUrl } from "./image-document";
import { createSvgDocument } from "./svg-document";
import type { ExampleDocuments, ExampleKey, ExampleLayer } from "./example-types";

export async function loadExampleDocuments(): Promise<ExampleDocuments> {
  const sampleImageSrc = createSampleImageDataUrl();

  return {
    geojson: createGeoJsonDocument(),
    image: createImageDocument(sampleImageSrc),
    svg: createSvgDocument(),
  };
}

/** What the panel's Add button adds: something visible, a little further along each time. */
export function createExampleLayer(
  example: ExampleKey,
  existingIds: ReadonlySet<string>,
): ExampleLayer {
  const offset = (existingIds.size % 6) * 24;

  if (example === "image") {
    return {
      bounds: { height: 200, width: 300, x: 120 + offset, y: 80 + offset },
      data: { kind: "image-overlay" },
      id: createLayerEditorUniqueId("overlay", existingIds),
      kind: "image-overlay",
      label: "New color",
      opacity: 0.6,
      style: { fill: "#3159a5" },
    };
  }

  if (example === "svg") {
    return {
      bounds: { height: 120, width: 220, x: 180 + offset, y: 120 + offset },
      data: { kind: "svg-shape", shape: "rect" },
      id: createLayerEditorUniqueId("rect", existingIds),
      kind: "svg-rect",
      label: "New rectangle",
      opacity: 1,
      style: { fill: "#87b1aa", stroke: "#273632", strokeWidth: 4 },
    };
  }

  return {
    data: { kind: "geojson", symbol: "area" },
    id: createLayerEditorUniqueId("area", existingIds),
    kind: "geojson",
    label: "New area",
    opacity: 0.8,
    sourceId: spareAreas[existingIds.size % spareAreas.length]!.id,
    style: { fill: "#f1c550", stroke: "#8a6a14", strokeWidth: 3 },
  };
}
