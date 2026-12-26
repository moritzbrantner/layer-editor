import type {
  LayerEditorDocument,
  LayerEditorLayer,
  LayerEditorSelection,
} from "@moritzbrantner/layer-editor";

export type ExampleKey = "geojson" | "image" | "svg";

export type GeoPoint = [number, number];

export type GeoGeometry =
  | { type: "LineString"; coordinates: GeoPoint[] }
  | { type: "Point"; coordinates: GeoPoint }
  | { type: "Polygon"; coordinates: GeoPoint[][] };

export type GeoFeature = {
  type: "Feature";
  geometry: GeoGeometry;
  properties?: {
    name?: string;
  };
};

export type GeoFeatureCollection = {
  type: "FeatureCollection";
  features: GeoFeature[];
};

export type ExampleSourceData =
  | {
      kind: "geojson";
      geojson: GeoFeatureCollection;
    }
  | {
      kind: "image";
      alt: string;
      src: string;
    };

export type ExampleLayerData =
  | {
      kind: "geojson";
      symbol: "area" | "line" | "marker";
    }
  | {
      kind: "image";
    }
  | {
      kind: "image-label";
      text: string;
    }
  | {
      kind: "image-overlay";
    }
  | {
      kind: "svg-shape";
      shape: "circle" | "path" | "rect" | "text";
      path?: string;
      text?: string;
    };

export type ExampleLayer = LayerEditorLayer<ExampleLayerData>;

export type ExampleDocument = LayerEditorDocument<
  ExampleLayerData,
  Record<string, unknown>,
  ExampleSourceData
>;

export type ExampleDocuments = Record<ExampleKey, ExampleDocument>;

export const exampleKeys = ["geojson", "image", "svg"] as const satisfies readonly ExampleKey[];

export const examples: Record<
  ExampleKey,
  { label: string; content: string; tryThis: string; selection: LayerEditorSelection }
> = {
  geojson: {
    label: "Map",
    content: "A map from GeoJSON, a file format for map data.",
    tryThis: "Drag Harbor water above Cycle route: it then covers the route.",
    selection: { layerIds: ["water"], primaryLayerId: "water" },
  },
  image: {
    label: "Photo",
    content: "A picture with a color tint and a caption on top.",
    tryThis: "Select Warm tint and change its blend mode.",
    selection: { layerIds: ["warm-grade"], primaryLayerId: "warm-grade" },
  },
  svg: {
    label: "Drawing",
    content: "A badge made of SVG vector shapes.",
    tryThis: "Move Halo to the top of the list and set its blend mode to Multiply.",
    selection: { layerIds: ["halo"], primaryLayerId: "halo" },
  },
};
