import {
  Button,
  EditorInspector,
  EditorInspectorContent,
  EditorPaneContent,
  Input,
  NativeSelect,
  NativeSelectOptGroup,
  NativeSelectOption,
  NumericInput,
  PropertySection,
  Slider,
} from "@moritzbrantner/ui";
import {
  resolveLayerEditorLayer,
  updateLayerEditorLayer,
  type LayerEditorBlendMode,
  type LayerEditorController,
} from "@moritzbrantner/layer-editor";
import { RotateCcw } from "lucide-react";
import { useState, type ReactNode } from "react";

import { blendModeGroups, blendModeHints, blendModeLabels } from "./blend-modes";
import type {
  ExampleDocument,
  ExampleLayer,
  ExampleLayerData,
  ExampleSourceData,
} from "./example-types";
import { layerColors, layerText, numberStyle, stringStyle } from "./example-utils";

const defaultStrokeWidth = 4;

export function LayerControls({
  controller,
  document,
  initialDocument,
  layer,
  selectedCount,
  onDocumentChange,
}: {
  controller: LayerEditorController<ExampleLayerData, Record<string, unknown>, ExampleSourceData>;
  document: ExampleDocument;
  /** What "Reset" goes back to. A layer that is not in it goes back to the defaults. */
  initialDocument: ExampleDocument;
  layer: ExampleLayer | null;
  selectedCount: number;
  onDocumentChange: (document: ExampleDocument, property?: string) => void;
}) {
  if (!layer) {
    return (
      <EditorPaneContent>
        <p className="m-0 text-sm text-muted-foreground">
          No layer is selected. Click one in the list or a shape on the canvas to edit its name,
          opacity, blend mode and colors.
        </p>
      </EditorPaneContent>
    );
  }

  const resolved = resolveLayerEditorLayer(document, layer.id);
  const locked = resolved?.effectiveLocked ?? false;
  const visible = resolved?.effectiveVisible ?? true;
  const group = resolved?.group ?? null;
  const initial = initialDocument.layers.find((item) => item.id === layer.id) ?? null;
  const colors = layerColors(layer);
  const text = layerText(layer);
  const initialText = initial ? layerText(initial) : null;
  const opacity = layer.opacity ?? 1;
  const initialOpacity = initial?.opacity ?? 1;
  const blendMode = layer.blendMode ?? "normal";
  const initialBlendMode = initial?.blendMode ?? "normal";
  const strokeWidth = numberStyle(layer, "strokeWidth", 0);

  const patchLayer = (patch: Partial<ExampleLayer>, property?: string) =>
    onDocumentChange(
      updateLayerEditorLayer(document, layer.id, patch),
      property && `${layer.id} ${property}`,
    );
  const patchStyle = (patch: Record<string, string | number>, property?: string) =>
    patchLayer({ style: { ...layer.style, ...patch } }, property);
  const patchText = (value: string, property?: string) => {
    if (layer.data?.kind === "image-label" || layer.data?.kind === "svg-shape") {
      patchLayer({ data: { ...layer.data, text: value } }, property);
    }
  };
  /** Going back is offered only where the example defined a value and it has changed. */
  const styleReset = (key: string) => {
    const value = initial?.style?.[key];
    return (typeof value === "string" || typeof value === "number") && layer.style?.[key] !== value
      ? () => patchStyle({ [key]: value })
      : undefined;
  };

  return (
    <EditorInspector className="bg-transparent" label={`${layer.label} properties`}>
      <EditorInspectorContent key={layer.id}>
        {selectedCount > 1 ? (
          <Note>
            {selectedCount} layers are selected. Changes here apply to {layer.label}.
          </Note>
        ) : null}
        {locked ? (
          <Note
            action={group?.locked ? "Unlock group" : "Unlock"}
            onAction={() =>
              group?.locked
                ? controller.toggleGroupLocked(group.id)
                : controller.toggleLayerLocked(layer.id)
            }
          >
            {group?.locked ? "The group is locked." : "This layer is locked."}
          </Note>
        ) : null}
        {visible ? null : (
          <Note
            action={group?.visible === false ? "Show group" : "Show"}
            onAction={() =>
              group?.visible === false
                ? controller.toggleGroupVisibility(group.id)
                : controller.toggleLayerVisibility(layer.id)
            }
          >
            {group?.visible === false ? "The group is hidden." : "This layer is hidden."}
          </Note>
        )}
        <PropertySection title="Layer">
          <div className="grid gap-2">
            <Property
              htmlFor="layer-name"
              label="Name"
              onReset={
                !locked && initial && initial.label !== layer.label
                  ? () => patchLayer({ label: initial.label })
                  : undefined
              }
            >
              <TextInput
                disabled={locked}
                id="layer-name"
                required
                value={layer.label}
                onValueChange={(label) => patchLayer({ label }, "name")}
              />
            </Property>
            {text === null ? null : (
              <Property
                htmlFor="layer-text"
                label="Text"
                onReset={
                  !locked && initialText !== null && initialText !== text
                    ? () => patchText(initialText)
                    : undefined
                }
              >
                <TextInput
                  disabled={locked}
                  id="layer-text"
                  value={text}
                  onValueChange={(value) => patchText(value, "text")}
                />
              </Property>
            )}
          </div>
        </PropertySection>
        <PropertySection title="Blending">
          <div className="grid gap-3">
            <Property
              htmlFor="layer-opacity"
              label="Opacity"
              onReset={
                !locked && opacity !== initialOpacity
                  ? () => patchLayer({ opacity: initialOpacity })
                  : undefined
              }
            >
              <div className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-3">
                <Slider
                  className="pointer-coarse:py-3"
                  disabled={locked}
                  max={1}
                  min={0}
                  step={0.01}
                  thumbAriaLabel="Opacity"
                  value={[opacity]}
                  onValueChange={([value = 1]) => patchLayer({ opacity: value }, "opacity")}
                />
                <NumericInput
                  disabled={locked}
                  displayPrecision={0}
                  id="layer-opacity"
                  max={100}
                  min={0}
                  step={5}
                  unit="%"
                  value={Math.round(opacity * 1000) / 10}
                  onValueChange={(value) => patchLayer({ opacity: value / 100 }, "opacity")}
                />
              </div>
            </Property>
            <Property
              htmlFor="layer-blend"
              label="Blend mode"
              onReset={
                !locked && blendMode !== initialBlendMode
                  ? () => patchLayer({ blendMode: initialBlendMode })
                  : undefined
              }
            >
              <NativeSelect
                aria-describedby="layer-blend-hint"
                className="w-full"
                disabled={locked}
                id="layer-blend"
                value={blendMode}
                onChange={(event) =>
                  patchLayer({ blendMode: event.target.value as LayerEditorBlendMode })
                }
              >
                {blendModeGroups.map((modes) => (
                  <NativeSelectOptGroup key={modes.label} label={modes.label}>
                    {modes.modes.map((mode) => (
                      <NativeSelectOption key={mode} value={mode}>
                        {blendModeLabels[mode]}
                      </NativeSelectOption>
                    ))}
                  </NativeSelectOptGroup>
                ))}
              </NativeSelect>
              <p id="layer-blend-hint" className="m-0 text-xs text-muted-foreground">
                {blendModeHints[blendMode]}
              </p>
              <BlendPreview
                blendMode={blendMode}
                color={
                  colors.fill
                    ? stringStyle(layer, "fill", "#8fb7ad")
                    : stringStyle(layer, "stroke", "#7d9b73")
                }
                opacity={opacity}
              />
            </Property>
          </div>
        </PropertySection>
        {colors.fill || colors.stroke ? (
          <PropertySection title="Colors">
            <div className="grid gap-3">
              {colors.fill ? (
                <ColorProperty
                  disabled={locked}
                  id="layer-fill"
                  label="Fill"
                  value={stringStyle(layer, "fill", "#8fb7ad")}
                  onReset={locked ? undefined : styleReset("fill")}
                  onValueChange={(fill) => patchStyle({ fill }, "fill")}
                />
              ) : null}
              {colors.stroke ? (
                <>
                  <ColorProperty
                    disabled={locked}
                    id="layer-stroke"
                    label="Outline"
                    value={stringStyle(layer, "stroke", "none")}
                    onReset={locked ? undefined : styleReset("stroke")}
                    onValueChange={(stroke) =>
                      // A color for an outline without a width would change nothing.
                      patchStyle(
                        { stroke, strokeWidth: strokeWidth || defaultStrokeWidth },
                        "stroke",
                      )
                    }
                  />
                  <Property
                    htmlFor="layer-stroke-width"
                    label="Outline width"
                    onReset={locked ? undefined : styleReset("strokeWidth")}
                  >
                    <NumericInput
                      disabled={locked}
                      id="layer-stroke-width"
                      max={60}
                      min={0}
                      step={1}
                      unit="px"
                      value={strokeWidth}
                      onValueChange={(value) => patchStyle({ strokeWidth: value }, "stroke width")}
                    />
                  </Property>
                </>
              ) : null}
            </div>
          </PropertySection>
        ) : null}
      </EditorInspectorContent>
    </EditorInspector>
  );
}

function Note({
  action,
  children,
  onAction,
}: {
  action?: string;
  children: ReactNode;
  onAction?: () => void;
}) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2 rounded-md border bg-muted/50 py-1 pr-1 pl-3 text-xs">
      <p className="m-0 py-1">{children}</p>
      {action ? (
        <Button
          className="shrink-0 pointer-coarse:min-h-10"
          size="sm"
          type="button"
          variant="outline"
          onClick={onAction}
        >
          {action}
        </Button>
      ) : null}
    </div>
  );
}

function Property({
  children,
  htmlFor,
  label,
  onReset,
}: {
  children: ReactNode;
  htmlFor: string;
  label: string;
  onReset?: () => void;
}) {
  return (
    <div className="grid gap-1.5">
      <div className="flex min-h-6 items-center justify-between pointer-coarse:min-h-10">
        <label className="text-xs font-medium" htmlFor={htmlFor}>
          {label}
        </label>
        {onReset ? (
          <Button
            aria-label={`Reset ${label.toLowerCase()}`}
            className="h-6 gap-1 px-1.5 text-xs text-muted-foreground pointer-coarse:h-10 pointer-coarse:px-3"
            size="sm"
            type="button"
            variant="ghost"
            onClick={onReset}
          >
            <RotateCcw aria-hidden="true" className="size-3" />
            Reset
          </Button>
        ) : null}
      </div>
      {children}
    </div>
  );
}

/** Applies each keystroke. A required text can be emptied while typing, but is not applied empty. */
function TextInput({
  disabled,
  id,
  required = false,
  value,
  onValueChange,
}: {
  disabled: boolean;
  id: string;
  required?: boolean;
  value: string;
  onValueChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = required && draft !== null && draft.trim() === "";

  return (
    <>
      <Input
        aria-describedby={invalid ? `${id}-error` : undefined}
        aria-invalid={invalid || undefined}
        className="pointer-coarse:h-11"
        disabled={disabled}
        id={id}
        type="text"
        value={draft ?? value}
        onBlur={() => setDraft(null)}
        onChange={(event) => {
          setDraft(event.target.value);
          if (!required || event.target.value.trim() !== "") {
            onValueChange(event.target.value);
          }
        }}
      />
      {invalid ? (
        <p className="m-0 text-xs text-destructive" id={`${id}-error`}>
          A layer needs a name. It keeps {value}.
        </p>
      ) : null}
    </>
  );
}

function ColorProperty({
  disabled,
  id,
  label,
  value,
  onReset,
  onValueChange,
}: {
  disabled: boolean;
  id: string;
  label: string;
  value: string;
  onReset?: () => void;
  onValueChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const color = parseHexColor(value);

  return (
    <Property htmlFor={id} label={label} onReset={onReset}>
      <div className="grid grid-cols-[4rem_minmax(0,1fr)] gap-2">
        <input
          className="color-input"
          disabled={disabled}
          id={id}
          type="color"
          value={color ?? "#ffffff"}
          onChange={(event) => onValueChange(event.target.value)}
        />
        <Input
          aria-label={`${label} color code`}
          aria-invalid={(draft !== null && !parseHexColor(draft)) || undefined}
          className="font-mono text-xs pointer-coarse:h-11"
          disabled={disabled}
          placeholder="#3159a5"
          spellCheck={false}
          type="text"
          value={draft ?? color ?? ""}
          onBlur={() => setDraft(null)}
          onChange={(event) => {
            setDraft(event.target.value);
            const typed = parseHexColor(event.target.value);
            if (typed) {
              onValueChange(typed);
            }
          }}
        />
      </div>
    </Property>
  );
}

const sampleColors = ["#ffffff", "#f1c550", "#bd6d54", "#4d765d", "#3159a5", "#18211e"];

/** Six colors, and the same six with the layer's color laid over their lower half. */
function BlendPreview({
  blendMode,
  color,
  opacity,
}: {
  blendMode: LayerEditorBlendMode;
  color: string;
  opacity: number;
}) {
  return (
    <figure className="m-0 grid gap-1">
      <svg
        aria-label={`Sample colors, and below them the same colors under this layer with ${blendModeLabels[blendMode]}`}
        className="h-12 w-full rounded-md border"
        preserveAspectRatio="none"
        role="img"
        style={{ isolation: "isolate" }}
        viewBox="0 0 6 2"
      >
        {sampleColors.map((sample, index) => (
          <rect key={sample} fill={sample} height="2" width="1.01" x={index} />
        ))}
        <rect
          fill={color}
          height="1"
          opacity={opacity}
          style={{ mixBlendMode: blendMode }}
          width="6.01"
          y="1"
        />
      </svg>
      <figcaption className="text-xs text-muted-foreground">
        Top: sample colors. Bottom: this layer over them.
      </figcaption>
    </figure>
  );
}

function parseHexColor(value: string) {
  const digits = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(value.trim())?.[1]?.toLowerCase();
  if (!digits) {
    return null;
  }
  return digits.length === 3
    ? `#${[...digits].map((digit) => digit + digit).join("")}`
    : `#${digits}`;
}
