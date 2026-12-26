import { serializeLayerEditorDocument } from "@moritzbrantner/layer-editor";
import { Button, CopyButton, copyText } from "@moritzbrantner/ui";
import { Download } from "lucide-react";
import { useState } from "react";

import type { ExampleDocument, ExampleKey } from "./example-types";

/** The JSON a host app would store. Pictures are cut short on screen, not in the copy. */
export function DocumentPanel({
  document,
  example,
}: {
  document: ExampleDocument;
  example: ExampleKey;
}) {
  const [copyFailed, setCopyFailed] = useState(false);
  const fullJson = () => JSON.stringify(serializeLayerEditorDocument(document), null, 2);

  const download = () => {
    const url = URL.createObjectURL(new Blob([fullJson()], { type: "application/json" }));
    const link = window.document.createElement("a");
    link.href = url;
    link.download = `layer-editor-${example}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 max-w-prose text-xs text-muted-foreground">
          This is what an app that uses the editor saves and loads again. It follows every edit. You
          can copy or download it here, but not edit it.
        </p>
        <div className="flex gap-2">
          <CopyButton
            className="pointer-coarse:min-h-10"
            copy={() => copyText(fullJson())}
            idleLabel="Copy"
            size="sm"
            value=""
            variant="outline"
            onCopied={() => setCopyFailed(false)}
            onCopyError={() => setCopyFailed(true)}
          />
          <Button
            className="pointer-coarse:min-h-10"
            size="sm"
            type="button"
            variant="outline"
            onClick={download}
          >
            <Download aria-hidden="true" />
            Download
          </Button>
        </div>
      </div>
      {copyFailed ? (
        <p className="m-0 text-xs text-destructive" role="alert">
          The browser did not allow copying. Download the file instead.
        </p>
      ) : null}
      <pre
        aria-label="Document as JSON"
        className="m-0 overflow-auto rounded-md bg-muted p-3 font-mono text-xs leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
        role="region"
        tabIndex={0}
      >
        {JSON.stringify(serializeLayerEditorDocument(document), shortenPictures, 2)}
      </pre>
    </div>
  );
}

function shortenPictures(_key: string, value: unknown) {
  return typeof value === "string" && value.startsWith("data:") && value.length > 100
    ? `${value.slice(0, 40)}… (${Math.round(value.length / 1024)} KB, shortened here)`
    : value;
}
