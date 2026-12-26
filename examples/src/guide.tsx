import { formatEditorShortcutLabel } from "@moenarch/editor-core/hotkeys";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@moritzbrantner/ui";
import { XIcon } from "lucide-react";
import { useState } from "react";

import { exampleKeys, examples } from "./example-types";

const repositoryUrl = "https://github.com/moritzbrantner/layer-editor";
const introStorageKey = "moritzbrantner.layer-editor.examples.intro-closed.v1";
const linkClassName = "font-medium text-primary underline underline-offset-2";

function readIntroClosed() {
  try {
    return window.localStorage.getItem(introStorageKey) === "1";
  } catch {
    return false;
  }
}

/** What this page is, until the visitor closes it. The guide keeps saying it. */
export function IntroLine({ onOpenGuide }: { onOpenGuide: () => void }) {
  const [closed, setClosed] = useState(readIntroClosed);
  if (closed) {
    return null;
  }

  return (
    <section
      aria-label="About this page"
      className="flex shrink-0 items-center gap-2 border-b bg-secondary py-1 pr-1 pl-3 text-sm text-secondary-foreground"
    >
      <p className="m-0 min-w-0 flex-1">
        A layers panel like in a drawing program, as a component for React apps.{" "}
        <span className="max-sm:hidden">
          Hide, reorder, group and blend the layers of a map, a photo or a drawing.{" "}
        </span>
        <button
          className={`${linkClassName} pointer-coarse:-my-2.5 pointer-coarse:min-h-10`}
          type="button"
          onClick={onOpenGuide}
        >
          What can I try?
        </button>
      </p>
      <Button
        aria-label="Close this line"
        className="shrink-0 pointer-coarse:size-10"
        size="icon-sm"
        type="button"
        variant="ghost"
        onClick={() => {
          setClosed(true);
          try {
            window.localStorage.setItem(introStorageKey, "1");
          } catch {
            // Without storage the line comes back on the next visit.
          }
        }}
      >
        <XIcon aria-hidden="true" />
      </Button>
    </section>
  );
}

export function SiteLinks({ className = "" }: { className?: string }) {
  return (
    <p className={`m-0 flex flex-wrap items-center gap-x-4 text-sm ${className}`}>
      <a
        className={`${linkClassName} inline-flex items-center pointer-coarse:min-h-10`}
        href={repositoryUrl}
      >
        Source code
      </a>
      <a
        className={`${linkClassName} inline-flex items-center pointer-coarse:min-h-10`}
        href={`${repositoryUrl}#readme`}
      >
        Documentation
      </a>
    </p>
  );
}

const layerRows = [
  [
    "Select",
    `Click a row. ${formatEditorShortcutLabel("Mod")} + click adds a row, Shift + click selects a range.`,
  ],
  [
    "Reorder",
    `Drag a row. On a touch screen, drag it by the dots on its left. With the keyboard, press ${formatEditorShortcutLabel("Alt+ArrowUp")} or ${formatEditorShortcutLabel("Alt+ArrowDown")}.`,
  ],
  ["Rename", "Double-click a name, press F2, or use the ⋯ menu of a row."],
  [
    "Group",
    `Select layers and press ${formatEditorShortcutLabel("Mod+G")} or the folder button, or drag a layer into a group. Hiding or locking a group applies to all in it.`,
  ],
  [
    "Duplicate, delete",
    `${formatEditorShortcutLabel("Mod+D")} and ${formatEditorShortcutLabel("Delete")}, or the ⋯ menu of a row.`,
  ],
] as const;

const canvasRows = [
  ["Select", "Click a shape. Locked layers let the click through to what is below."],
  ["Move the view", "Drag, or press the arrow keys."],
  ["Zoom", "Scroll or pinch, or press + and −. 0 shows everything again."],
  [
    "Undo, redo",
    `${formatEditorShortcutLabel("Mod+Z")} and ${formatEditorShortcutLabel("Mod+Shift+Z")}.`,
  ],
] as const;

export function Guide({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Guide</DialogTitle>
          <DialogDescription>
            Layer Editor is a layers panel like in a drawing program, as a component for React apps.
            The panel edits the list of layers. The app around it draws them, as this page does on
            the canvas.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 text-sm">
          <section className="grid gap-1.5">
            <h3 className="m-0 font-semibold">Three examples, same panel</h3>
            <Facts
              rows={exampleKeys.map((key) => [
                examples[key].label,
                `${examples[key].content} Try this: ${examples[key].tryThis}`,
              ])}
            />
          </section>
          <section className="grid gap-1.5">
            <h3 className="m-0 font-semibold">Layers</h3>
            <Facts rows={layerRows} />
          </section>
          <section className="grid gap-1.5">
            <h3 className="m-0 font-semibold">Canvas</h3>
            <Facts rows={canvasRows} />
          </section>
          <p className="m-0 text-muted-foreground">
            Reloading the page discards your edits. To keep them, download the document as JSON.
          </p>
          <SiteLinks />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Facts({ rows }: { rows: ReadonlyArray<readonly [term: string, text: string]> }) {
  return (
    <dl className="m-0 grid gap-x-4 gap-y-1.5 sm:grid-cols-[8rem_minmax(0,1fr)]">
      {rows.map(([term, text]) => (
        <div key={term} className="contents">
          <dt className="font-medium">{term}</dt>
          <dd className="m-0 text-muted-foreground max-sm:mb-1">{text}</dd>
        </div>
      ))}
    </dl>
  );
}
