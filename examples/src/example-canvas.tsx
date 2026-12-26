import {
  createEditorViewportState,
  panEditorViewport,
  zoomEditorViewportAtPoint,
  type EditorViewportState,
} from "@moenarch/editor-core";
import { formatEditorShortcutLabel } from "@moenarch/editor-core/hotkeys";
import {
  getLayerEditorRenderStack,
  type LayerEditorController,
} from "@moritzbrantner/layer-editor";
import { EditorToolbar, EditorToolbarButton, EditorToolbarGroup } from "@moritzbrantner/ui";
import { MaximizeIcon, Redo2, RotateCcw, Undo2, ZoomInIcon, ZoomOutIcon } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

import {
  examples,
  type ExampleDocument,
  type ExampleKey,
  type ExampleLayerData,
  type ExampleSourceData,
} from "./example-types";
import { LayerArtwork, PageBackground, pageSize } from "./layer-artwork";

type ExampleController = LayerEditorController<
  ExampleLayerData,
  Record<string, unknown>,
  ExampleSourceData
>;

type Point = { x: number; y: number };
type Box = Point & { height: number; id: string; width: number };

const fitView = createEditorViewportState();
const zoomClamp = { maxZoom: 8, minZoom: 0.25 };
const zoomStep = 1.25;
const margin = 16;
/** How far a press may move and still count as a click, in screen pixels. */
const clickTolerance = 5;

export function ExampleCanvas({
  canRedo,
  canStartOver,
  canUndo,
  controller,
  document,
  example,
  notice,
  onRedo,
  onStartOver,
  onUndo,
}: {
  canRedo: boolean;
  canStartOver: boolean;
  canUndo: boolean;
  controller: ExampleController;
  document: ExampleDocument;
  example: ExampleKey;
  notice: ReactNode;
  onRedo: () => void;
  onStartOver: () => void;
  onUndo: () => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<EditorViewportState>(fitView);
  const gesture = usePanZoomGesture(svgRef, setView);
  const stack = getLayerEditorRenderStack(document, { order: "reverse-document" });
  const { selection } = controller;
  const selectionBoxes = useSelectionBoxes(svgRef, document, selection.layerIds);

  const zoomBy = (factor: number) =>
    setView((current) =>
      zoomEditorViewportAtPoint(
        current,
        current.zoom * factor,
        { x: pageSize.width / 2, y: pageSize.height / 2 },
        zoomClamp,
      ),
    );

  const selectAt = (event: PointerEvent<SVGSVGElement>) => {
    const additive = event.ctrlKey || event.metaKey || event.shiftKey;
    const hit = window.document
      .elementsFromPoint(event.clientX, event.clientY)
      .map((element) => element.closest<SVGGElement>("[data-layer-id]")?.dataset)
      .find((data) => data?.layerId && data.locked !== "true");

    if (hit?.layerId) {
      controller.selectLayer(hit.layerId, additive);
    } else if (!additive) {
      controller.clearSelection();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const modifier = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    const pan = {
      arrowdown: { x: 0, y: -40 },
      arrowleft: { x: 40, y: 0 },
      arrowright: { x: -40, y: 0 },
      arrowup: { x: 0, y: 40 },
    }[key];

    if (modifier && key === "d") {
      controller.duplicateSelectedLayers();
    } else if (modifier && key === "g") {
      controller.groupSelectedLayers();
    } else if (modifier || event.altKey) {
      return;
    } else if (pan) {
      setView((current) => panEditorViewport(current, pan));
    } else if (key === "+" || key === "=") {
      zoomBy(zoomStep);
    } else if (key === "-") {
      zoomBy(1 / zoomStep);
    } else if (key === "0") {
      setView(fitView);
    } else if (key === "delete" || key === "backspace") {
      controller.removeSelectedLayers();
    } else if (key === "escape") {
      controller.clearSelection();
    } else {
      return;
    }
    event.preventDefault();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <EditorToolbar
        aria-label="Canvas"
        className="canvas-bar rounded-none border-x-0 border-t-0 px-2 py-1 shadow-none"
        density="compact"
      >
        <EditorToolbarGroup aria-label="History">
          <EditorToolbarButton
            disabled={!canUndo}
            icon={<Undo2 aria-hidden="true" />}
            label="Undo"
            aria-keyshortcuts="Control+Z Meta+Z"
            shortcut={formatEditorShortcutLabel("Mod+Z")}
            onClick={onUndo}
          />
          <EditorToolbarButton
            disabled={!canRedo}
            icon={<Redo2 aria-hidden="true" />}
            label="Redo"
            aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"
            shortcut={formatEditorShortcutLabel("Mod+Shift+Z")}
            onClick={onRedo}
          />
          <EditorToolbarButton
            disabled={!canStartOver}
            icon={<RotateCcw aria-hidden="true" />}
            label="Reset example"
            onClick={onStartOver}
          />
        </EditorToolbarGroup>
        <EditorToolbarGroup aria-label="Zoom" className="ms-auto">
          <EditorToolbarButton
            disabled={view.zoom <= zoomClamp.minZoom}
            icon={<ZoomOutIcon aria-hidden="true" />}
            label="Zoom out"
            shortcut="-"
            onClick={() => zoomBy(1 / zoomStep)}
          />
          <span aria-live="polite" className="w-11 text-center text-xs tabular-nums">
            {Math.round(view.zoom * 100)}%
          </span>
          <EditorToolbarButton
            disabled={view.zoom >= zoomClamp.maxZoom}
            icon={<ZoomInIcon aria-hidden="true" />}
            label="Zoom in"
            shortcut="+"
            onClick={() => zoomBy(zoomStep)}
          />
          <EditorToolbarButton
            icon={<MaximizeIcon aria-hidden="true" />}
            label="Fit view"
            shortcut="0"
            onClick={() => setView(fitView)}
          />
        </EditorToolbarGroup>
      </EditorToolbar>

      <div className="relative min-h-0 flex-1 bg-muted/30">
        <svg
          ref={svgRef}
          aria-label={`${examples[example].label} canvas. Arrow keys move the view, plus and minus zoom, 0 fits it.`}
          className="example-canvas absolute inset-0 size-full"
          role="application"
          tabIndex={0}
          viewBox={`${-margin} ${-margin} ${pageSize.width + 2 * margin} ${pageSize.height + 2 * margin}`}
          onKeyDown={handleKeyDown}
          onPointerCancel={gesture.cancel}
          onPointerDown={gesture.down}
          onPointerMove={gesture.move}
          onPointerUp={(event) => {
            if (gesture.up(event)) {
              selectAt(event);
            }
          }}
        >
          {/* An empty part of an SVG gets no pointer events, so this takes them around the page. */}
          <rect fill="transparent" height="10000" width="10000" x="-5000" y="-5000" />
          <g transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}>
            {/* Blend modes mix with the page and the layers below, not with the app around them. */}
            <g style={{ isolation: "isolate" }}>
              <PageBackground example={example} />
              {stack.map((entry) => (
                <g
                  key={entry.layer.id}
                  data-layer-id={entry.layer.id}
                  data-locked={entry.effectiveLocked}
                  opacity={entry.effectiveOpacity}
                  style={{ mixBlendMode: entry.effectiveBlendMode }}
                >
                  <LayerArtwork layer={entry.layer} source={entry.source} />
                </g>
              ))}
            </g>
            <g className="selection-boxes" pointerEvents="none">
              {selectionBoxes.map(({ height, id, width, x, y }) => (
                <g key={id}>
                  <rect height={height} width={width} x={x} y={y} />
                  <rect height={height} width={width} x={x} y={y} />
                </g>
              ))}
            </g>
          </g>
        </svg>
        {stack.length === 0 ? (
          <p className="pointer-events-none absolute inset-x-4 top-4 m-0 text-center text-sm font-medium">
            <span className="rounded-md bg-card px-3 py-1.5 shadow">
              {document.layers.length === 0
                ? "There are no layers. Undo, or add one in the Layers panel."
                : "All layers are hidden. Show one with its eye button."}
            </span>
          </p>
        ) : null}
        <div className="pointer-events-none absolute inset-x-2 bottom-2 flex justify-center">
          {notice}
        </div>
      </div>
      <p className="m-0 border-t px-3 py-1 text-xs text-muted-foreground max-lg:hidden">
        Click a shape to select its layer, Shift+click to add another. Drag to move the view, scroll
        to zoom.
      </p>
    </div>
  );
}

/** Dragging moves the view, two fingers or the wheel zoom it. Reports whether a press was a click. */
function usePanZoomGesture(
  svgRef: React.RefObject<SVGSVGElement | null>,
  setView: React.Dispatch<React.SetStateAction<EditorViewportState>>,
) {
  const pointers = useRef(new Map<number, Point>());
  const start = useRef<Point | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) {
      return;
    }

    // React listens to the wheel passively, so it cannot keep Ctrl+wheel from zooming the page.
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const pixels =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 33 : event.deltaY;
      const speed = event.ctrlKey ? 0.01 : 0.0015;
      const point = toCanvasPoint(svg, { x: event.clientX, y: event.clientY });
      setView((current) =>
        zoomEditorViewportAtPoint(
          current,
          current.zoom * Math.exp(-pixels * speed),
          point,
          zoomClamp,
        ),
      );
    };
    svg.addEventListener("wheel", handleWheel, { passive: false });
    return () => svg.removeEventListener("wheel", handleWheel);
  }, [setView, svgRef]);

  const release = (event: PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId);
  };

  return {
    cancel: release,
    down: (event: PointerEvent<SVGSVGElement>) => {
      if (event.button !== 0) {
        return;
      }

      const point = { x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
      moved.current = pointers.current.size > 0;
      start.current = point;
      pointers.current.set(event.pointerId, point);
    },
    move: (event: PointerEvent<SVGSVGElement>) => {
      const previous = pointers.current.get(event.pointerId);
      if (!previous) {
        return;
      }

      const next = { x: event.clientX, y: event.clientY };
      const origin = start.current ?? next;
      if (!moved.current && distance(origin, next) < clickTolerance) {
        return;
      }

      moved.current = true;
      const before = [...pointers.current.values()];
      pointers.current.set(event.pointerId, next);
      const after = [...pointers.current.values()];
      const svg = event.currentTarget;
      const from = toCanvasPoint(svg, center(before));
      const to = toCanvasPoint(svg, center(after));
      const factor =
        before.length === 2
          ? distance(after[0]!, after[1]!) / Math.max(1, distance(before[0]!, before[1]!))
          : 1;
      setView((current) =>
        zoomEditorViewportAtPoint(
          panEditorViewport(current, { x: to.x - from.x, y: to.y - from.y }),
          current.zoom * factor,
          to,
          zoomClamp,
        ),
      );
    },
    up: (event: PointerEvent<SVGSVGElement>) => {
      const clicked = pointers.current.has(event.pointerId) && !moved.current;
      release(event);
      return clicked;
    },
  };
}

/** Measures the drawn layers, because only the browser knows how large text and paths are. */
function useSelectionBoxes(
  svgRef: React.RefObject<SVGSVGElement | null>,
  document: ExampleDocument,
  layerIds: readonly string[],
) {
  const [boxes, setBoxes] = useState<Box[]>([]);
  const selectedIds = layerIds.join("\n");

  useLayoutEffect(() => {
    const ids = new Set(selectedIds.split("\n"));
    const layers = svgRef.current?.querySelectorAll<SVGGElement>("[data-layer-id]") ?? [];
    setBoxes(
      [...layers].flatMap((element) => {
        const id = element.dataset.layerId ?? "";
        if (!ids.has(id)) {
          return [];
        }
        const { height, width, x, y } = element.getBBox();
        const gap = 6;
        return { height: height + 2 * gap, id, width: width + 2 * gap, x: x - gap, y: y - gap };
      }),
    );
  }, [document, selectedIds, svgRef]);

  return boxes;
}

function toCanvasPoint(svg: SVGSVGElement, point: Point): Point {
  const matrix = svg.getScreenCTM();
  return matrix ? new DOMPoint(point.x, point.y).matrixTransform(matrix.inverse()) : point;
}

function center(points: readonly Point[]): Point {
  return {
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
  };
}

function distance(left: Point, right: Point) {
  return Math.hypot(left.x - right.x, left.y - right.y);
}
