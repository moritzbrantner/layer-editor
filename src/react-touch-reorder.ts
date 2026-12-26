"use client";

import { useRef, type PointerEvent } from "react";

import type { LayerEditorLayerDropPosition } from "./core";
import type { LayerEditorController } from "./react-types";

type TouchDropTarget =
  | { element: HTMLElement; id: string; kind: "layer"; position: LayerEditorLayerDropPosition }
  | { element: HTMLElement; id: string | null; kind: "group" };

const dropAttribute = "data-layer-editor-touch-drop";

/**
 * Reordering by finger, started from a row's grip. Browsers start their own drag and drop from a
 * touch late or not at all, so a mouse keeps that path and touch gets this one.
 */
export function useLayerTouchReorder<
  TLayerData = Record<string, unknown>,
  TGroupData = Record<string, unknown>,
  TSourceData = Record<string, unknown>,
>({
  controller,
  layerId,
  onDragLayerChange,
  onDragStateClear,
}: {
  controller: LayerEditorController<TLayerData, TGroupData, TSourceData>;
  layerId: string;
  onDragLayerChange: (layerId: string | null) => void;
  onDragStateClear: () => void;
}) {
  const activePointerId = useRef<number | null>(null);
  const target = useRef<TouchDropTarget | null>(null);

  const setTarget = (nextTarget: TouchDropTarget | null) => {
    target.current?.element.removeAttribute(dropAttribute);
    target.current = nextTarget;
    nextTarget?.element.setAttribute(
      dropAttribute,
      nextTarget.kind === "layer" ? nextTarget.position : "inside",
    );
  };

  const end = () => {
    activePointerId.current = null;
    setTarget(null);
    onDragStateClear();
  };

  return {
    /** Whether a finger is dragging this row; the browser's own drag must not start then. */
    isActive: () => activePointerId.current !== null,
    gripProps: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType === "mouse" || controller.readOnly || !event.isPrimary) {
          return;
        }

        event.currentTarget.setPointerCapture?.(event.pointerId);
        activePointerId.current = event.pointerId;
        onDragLayerChange(layerId);
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (activePointerId.current === event.pointerId) {
          setTarget(
            findTouchDropTarget(event.currentTarget, layerId, event.clientX, event.clientY),
          );
        }
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        if (activePointerId.current !== event.pointerId) {
          return;
        }

        const dropTarget = target.current;
        end();
        if (dropTarget?.kind === "layer") {
          controller.moveLayerRelativeTo(layerId, dropTarget.id, dropTarget.position);
        } else if (dropTarget) {
          controller.moveLayerToGroup(layerId, dropTarget.id);
        }
      },
      onPointerCancel: (event: PointerEvent<HTMLElement>) => {
        if (activePointerId.current === event.pointerId) {
          end();
        }
      },
    },
  };
}

function findTouchDropTarget(
  grip: HTMLElement,
  layerId: string,
  x: number,
  y: number,
): TouchDropTarget | null {
  const element = grip.ownerDocument
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-layer-editor-tree-item-key], [data-layer-editor-root-drop]");
  if (!element || element.closest('[role="tree"]') !== grip.closest('[role="tree"]')) {
    return null;
  }

  const itemKey = element.dataset.layerEditorTreeItemKey;
  if (itemKey === undefined) {
    return { element, id: null, kind: "group" };
  }

  const id = itemKey.slice(itemKey.indexOf(":") + 1);
  if (itemKey.startsWith("group:")) {
    return { element, id, kind: "group" };
  }

  if (id === layerId) {
    return null;
  }

  const bounds = element.getBoundingClientRect();
  return {
    element,
    id,
    kind: "layer",
    position: y <= bounds.top + bounds.height / 2 ? "before" : "after",
  };
}
