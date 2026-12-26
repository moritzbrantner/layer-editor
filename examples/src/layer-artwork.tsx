import type { LayerEditorBounds, LayerEditorSource } from "@moritzbrantner/layer-editor";
import { useState } from "react";

import type { ExampleKey, ExampleLayer, ExampleSourceData, GeoFeature } from "./example-types";
import {
  isGeoJsonSourceData,
  isImageSourceData,
  numberStyle,
  pointsToPath,
  pointsToString,
  stringStyle,
} from "./example-utils";

export const pageSize = { height: 480, width: 760 };

/** What lies under every layer. It is not a layer itself. */
export function PageBackground({ example }: { example: ExampleKey }) {
  if (example === "geojson") {
    return (
      <>
        <defs>
          <pattern id="street-grid" width="58" height="58" patternUnits="userSpaceOnUse">
            <path d="M 58 0 L 0 0 0 58" fill="none" stroke="#d5dde3" strokeWidth="1" />
          </pattern>
        </defs>
        <rect {...pageSize} fill="#f4f2e9" rx="10" />
        <rect {...pageSize} fill="url(#street-grid)" opacity="0.75" rx="10" />
      </>
    );
  }

  return <rect {...pageSize} fill={example === "image" ? "#cbd3ce" : "#f7f5ee"} rx="10" />;
}

export function LayerArtwork({
  layer,
  source,
}: {
  layer: ExampleLayer;
  source: LayerEditorSource<ExampleSourceData> | null;
}) {
  switch (layer.data?.kind) {
    case "geojson":
      return isGeoJsonSourceData(source?.data)
        ? source.data.geojson.features.map((feature, index) => (
            <GeoFeatureShape key={index} feature={feature} layer={layer} />
          ))
        : null;
    case "image":
      return layer.bounds ? (
        <Picture
          bounds={layer.bounds}
          src={isImageSourceData(source?.data) ? source.data.src : ""}
        />
      ) : null;
    case "image-overlay":
      return layer.bounds ? (
        <rect
          {...rectBounds(layer.bounds)}
          fill={stringStyle(layer, "fill", "#f1c550")}
          rx="4"
          transform={rotation(layer.bounds)}
        />
      ) : null;
    case "image-label":
      return layer.bounds ? (
        <g transform={rotation(layer.bounds)}>
          <rect {...rectBounds(layer.bounds)} fill="#1f2c29" fillOpacity="0.75" />
          <text
            dominantBaseline="central"
            fill={stringStyle(layer, "fill", "#f7f2de")}
            fontSize="28"
            fontWeight="800"
            x={layer.bounds.x + 22}
            y={layer.bounds.y + layer.bounds.height / 2}
          >
            {layer.data.text}
          </text>
        </g>
      ) : null;
    case "svg-shape":
      return <Shape layer={layer} data={layer.data} />;
    default:
      return null;
  }
}

function GeoFeatureShape({ feature, layer }: { feature: GeoFeature; layer: ExampleLayer }) {
  const fill = stringStyle(layer, "fill", "#8fb7ad");
  const stroke = stringStyle(layer, "stroke", "#21443d");
  const strokeWidth = numberStyle(layer, "strokeWidth", 3);

  if (feature.geometry.type === "Polygon") {
    return (
      <path
        d={feature.geometry.coordinates.map(pointsToPath).join(" ")}
        fill={fill}
        fillRule="evenodd"
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }

  if (feature.geometry.type === "LineString") {
    const points = pointsToString(feature.geometry.coordinates);
    return (
      <>
        <polyline
          fill="none"
          points={points}
          stroke={stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={strokeWidth}
        />
        <polyline fill="none" points={points} {...wideHitArea} />
      </>
    );
  }

  const [x, y] = feature.geometry.coordinates;

  return (
    <g>
      <circle cx={x} cy={y} fill={fill} r="10" stroke={stroke} strokeWidth={strokeWidth} />
      {feature.properties?.name ? (
        <text className="map-label" x={x + 16} y={y + 5}>
          {feature.properties.name}
        </text>
      ) : null}
    </g>
  );
}

function Picture({ bounds, src }: { bounds: LayerEditorBounds; src: string }) {
  const [state, setState] = useState<"failed" | "loading" | "ready">(src ? "loading" : "failed");

  return (
    <g transform={rotation(bounds)}>
      {state === "ready" ? null : (
        <>
          <rect {...rectBounds(bounds)} fill="#e9ecea" />
          <text
            dominantBaseline="central"
            fill="#31403b"
            fontSize="20"
            textAnchor="middle"
            x={bounds.x + bounds.width / 2}
            y={bounds.y + bounds.height / 2}
          >
            {state === "loading" ? "Loading the picture…" : "The picture could not be loaded."}
          </text>
        </>
      )}
      {src ? (
        <image
          {...rectBounds(bounds)}
          href={src}
          preserveAspectRatio="xMidYMid slice"
          onError={() => setState("failed")}
          onLoad={() => setState("ready")}
        />
      ) : null}
    </g>
  );
}

function Shape({
  data,
  layer,
}: {
  data: Extract<ExampleLayer["data"], { kind: "svg-shape" }>;
  layer: ExampleLayer;
}) {
  const { bounds } = layer;
  const fill = stringStyle(layer, "fill", "#22312f");
  const paint = {
    fill,
    stroke: stringStyle(layer, "stroke", "none"),
    strokeWidth: numberStyle(layer, "strokeWidth", 0),
  };

  if (data.shape === "path") {
    return (
      <>
        <path {...paint} d={data.path ?? ""} fill="none" />
        <path d={data.path ?? ""} fill="none" {...wideHitArea} />
      </>
    );
  }
  if (!bounds) {
    return null;
  }
  if (data.shape === "rect") {
    return <rect {...paint} {...rectBounds(bounds)} rx="24" transform={rotation(bounds)} />;
  }
  if (data.shape === "circle") {
    return (
      <circle
        {...paint}
        cx={bounds.x + bounds.width / 2}
        cy={bounds.y + bounds.height / 2}
        r={bounds.width / 2}
      />
    );
  }

  return (
    <text fill={fill} fontSize="74" fontWeight="900" x={bounds.x} y={bounds.y}>
      {data.text}
    </text>
  );
}

/** Makes a thin line easier to hit, without drawing anything. */
const wideHitArea = { pointerEvents: "stroke", stroke: "transparent", strokeWidth: 22 } as const;

function rectBounds({ height, width, x, y }: LayerEditorBounds) {
  return { height, width, x, y };
}

function rotation(bounds: LayerEditorBounds) {
  return bounds.rotation
    ? `rotate(${bounds.rotation} ${bounds.x + bounds.width / 2} ${bounds.y + bounds.height / 2})`
    : undefined;
}
