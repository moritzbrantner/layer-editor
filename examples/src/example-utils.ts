import type { ExampleDocument, ExampleLayer, ExampleSourceData, GeoPoint } from "./example-types";
import { blendModeLabels } from "./blend-modes";

/** The second line of a row: what the layer is, and what differs from a plain opaque layer. */
export function renderLayerMeta(layer: ExampleLayer) {
  const opacity = Math.round((layer.opacity ?? 1) * 100);
  const blendMode = layer.blendMode ?? "normal";

  return [
    layerContentLabel(layer),
    // Next to a blend mode there is no room for the word.
    opacity < 100 ? `${opacity}%${blendMode === "normal" ? " opacity" : ""}` : null,
    blendMode === "normal" ? null : blendModeLabels[blendMode],
  ]
    .filter(Boolean)
    .join(" · ");
}

function layerContentLabel({ data, kind }: ExampleLayer) {
  switch (data?.kind) {
    case "geojson":
      return { area: "Areas", line: "Line", marker: "Points" }[data.symbol];
    case "image":
      return "Picture";
    case "image-label":
      return "Text";
    case "image-overlay":
      return "Color";
    case "svg-shape":
      return { circle: "Circle", path: "Path", rect: "Rectangle", text: "Text" }[data.shape];
    default:
      return kind;
  }
}

/** Which colors the layer is drawn with, so the panel offers no color that changes nothing. */
export function layerColors({ data }: ExampleLayer): { fill: boolean; stroke: boolean } {
  switch (data?.kind) {
    case "geojson":
      return { fill: data.symbol !== "line", stroke: true };
    case "image-label":
    case "image-overlay":
      return { fill: true, stroke: false };
    case "svg-shape":
      return {
        fill: data.shape !== "path",
        stroke: data.shape !== "text",
      };
    default:
      return { fill: false, stroke: false };
  }
}

/** The text a layer shows, or null when it shows none. */
export function layerText({ data }: ExampleLayer) {
  if (data?.kind === "image-label") {
    return data.text;
  }
  return data?.kind === "svg-shape" && data.shape === "text" ? (data.text ?? "") : null;
}

/**
 * Puts the layers in the order the panel lists them: groups first, then the layers outside groups.
 * What is higher in the list is then also what is drawn on top.
 */
export function orderLayersLikeList(document: ExampleDocument): ExampleDocument {
  const groupedIds = (document.groups ?? []).flatMap((group) => group.layerIds);
  const layersById = new Map(document.layers.map((layer) => [layer.id, layer]));
  const layers = [
    ...groupedIds.flatMap((id) => layersById.get(id) ?? []),
    ...document.layers.filter((layer) => !groupedIds.includes(layer.id)),
  ];

  return layers.every((layer, index) => layer === document.layers[index])
    ? document
    : { ...document, layers };
}

export function isGeoJsonSourceData(
  data: ExampleSourceData | undefined,
): data is Extract<ExampleSourceData, { kind: "geojson" }> {
  return data?.kind === "geojson";
}

export function isImageSourceData(
  data: ExampleSourceData | undefined,
): data is Extract<ExampleSourceData, { kind: "image" }> {
  return data?.kind === "image";
}

export function pointsToString(points: GeoPoint[]) {
  return points.map(([x, y]) => `${x},${y}`).join(" ");
}

export function pointsToPath(points: GeoPoint[]) {
  const [firstPoint, ...restPoints] = points;
  if (!firstPoint) {
    return "";
  }

  return `M ${firstPoint[0]} ${firstPoint[1]} ${restPoints
    .map(([x, y]) => `L ${x} ${y}`)
    .join(" ")} Z`;
}

export function stringStyle(layer: ExampleLayer, key: string, fallback: string) {
  const value = layer.style?.[key];
  return typeof value === "string" ? value : fallback;
}

export function numberStyle(layer: ExampleLayer, key: string, fallback: number) {
  const value = layer.style?.[key];
  return typeof value === "number" ? value : fallback;
}
