import { useQuery } from "@tanstack/react-query";
import {
  Button,
  EditorPane,
  EditorPaneContent,
  EditorPaneHeader,
  EditorPaneLayout,
  EditorPaneMain,
  EditorPaneToggle,
  EditorToolbar,
  EditorToolbarButton,
  EditorToolbarGroup,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@moritzbrantner/ui";
import { LayerEditorPanel } from "@moritzbrantner/layer-editor";
import { Braces, CircleHelp } from "lucide-react";
import { useEffect, useState } from "react";

import { useExampleInAddress, useWideWindow } from "./browser-state";
import { DocumentPanel } from "./document-panel";
import { ExampleCanvas } from "./example-canvas";
import { createExampleLayer, loadExampleDocuments } from "./example-state";
import { exampleKeys, examples, type ExampleDocuments, type ExampleKey } from "./example-types";
import { renderLayerMeta } from "./example-utils";
import { Guide, IntroLine, SiteLinks } from "./guide";
import { LayerControls } from "./layer-controls";
import { useExampleEditor } from "./use-example-editor";

const layersPaneId = "layer-editor-layers";
const propertiesPaneId = "layer-editor-properties";
const documentPaneId = "layer-editor-document";

export function App() {
  const examplesQuery = useQuery({
    queryFn: loadExampleDocuments,
    queryKey: ["layer-editor", "examples"],
  });

  if (examplesQuery.isError) {
    return (
      <ShellMessage
        title="The examples could not be loaded"
        detail={examplesQuery.error instanceof Error ? examplesQuery.error.message : undefined}
      />
    );
  }

  return examplesQuery.data ? (
    <Workbench documents={examplesQuery.data} />
  ) : (
    <ShellMessage title="Loading the examples…" />
  );
}

function Workbench({ documents }: { documents: ExampleDocuments }) {
  const [example, openExample] = useExampleInAddress();
  const [guideOpen, setGuideOpen] = useState(false);
  const wide = useWideWindow();
  const editor = useExampleEditor(example, documents);
  const { document, selection } = editor;
  const { label } = examples[example];
  const selectedLayer =
    document.layers.find((layer) => layer.id === selection.primaryLayerId) ?? null;

  useEffect(() => {
    window.document.title = `${label} – Layer Editor Examples`;
  }, [label]);

  const canvas = (
    <ExampleCanvas
      key={example}
      canRedo={editor.canRedo}
      canStartOver={editor.canStartOver}
      canUndo={editor.canUndo}
      controller={editor.controller}
      document={document}
      example={example}
      notice={
        editor.deletedLabels ? (
          <DeletedNotice labels={editor.deletedLabels} onUndo={editor.undo} />
        ) : null
      }
      onRedo={editor.redo}
      onStartOver={editor.startOver}
      onUndo={editor.undo}
    />
  );
  const layers = (
    <LayerEditorPanel
      key={example}
      createLayer={({ existingIds }) => createExampleLayer(example, existingIds)}
      document={document}
      renderLayerMeta={renderLayerMeta}
      selection={selection}
      onDocumentChange={(next) => editor.commit(next)}
      onSelectionChange={editor.setSelection}
    />
  );
  const properties = (
    <LayerControls
      controller={editor.controller}
      document={document}
      initialDocument={editor.initialDocument}
      layer={selectedLayer}
      selectedCount={selection.layerIds.length}
      onDocumentChange={editor.commit}
    />
  );
  const json = <DocumentPanel document={document} example={example} />;

  const exampleTabs = (
    <Tabs value={example} onValueChange={(value) => openExample(value as ExampleKey)}>
      <TabsList aria-label="Example">
        {exampleKeys.map((key) => (
          <TabsTrigger key={key} className="pointer-coarse:min-h-10" value={key}>
            {examples[key].label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
  const about = (
    <p className="m-0 shrink-0 border-b px-3 py-1.5 text-xs text-muted-foreground">
      {examples[example].content} <strong className="text-foreground">Try this:</strong>{" "}
      {examples[example].tryThis}
    </p>
  );

  return (
    <main className="flex h-dvh min-h-0 flex-col overflow-hidden bg-background text-foreground">
      {wide ? (
        <EditorPaneLayout orientation="vertical">
          <EditorToolbar
            aria-label="Page"
            className="rounded-none border-x-0 border-t-0 shadow-none"
          >
            <EditorPaneToggle paneId={layersPaneId} title="Show or hide the layers" />
            <h1 className="m-0 text-sm font-semibold">Layer Editor</h1>
            {exampleTabs}
            <SiteLinks className="ms-auto" />
            <EditorToolbarGroup aria-label="Help and panels">
              <EditorToolbarButton
                icon={<CircleHelp aria-hidden="true" />}
                label="Guide"
                showLabel
                onClick={() => setGuideOpen(true)}
              />
              <EditorPaneToggle
                className="w-auto gap-1.5 px-3"
                paneId={documentPaneId}
                title="Show or hide the document as JSON"
              >
                <Braces aria-hidden="true" />
                JSON
              </EditorPaneToggle>
              <EditorPaneToggle paneId={propertiesPaneId} title="Show or hide the properties" />
            </EditorToolbarGroup>
          </EditorToolbar>
          <IntroLine onOpenGuide={() => setGuideOpen(true)} />
          <EditorPaneMain className="flex min-h-0 flex-col overflow-hidden">
            <EditorPaneLayout>
              <EditorPane
                rail={false}
                defaultSize={340}
                id={layersPaneId}
                label="Layers"
                maxSize={480}
                minSize={280}
                side="start"
              >
                <EditorPaneHeader title="Layers" />
                <EditorPaneContent>{layers}</EditorPaneContent>
              </EditorPane>
              <EditorPaneMain
                aria-label={`${label} example`}
                className="flex flex-col overflow-hidden"
                role="region"
              >
                {about}
                <div className="min-h-0 flex-1">{canvas}</div>
              </EditorPaneMain>
              <EditorPane
                rail={false}
                defaultSize={300}
                id={propertiesPaneId}
                label="Properties"
                minSize={240}
                side="end"
              >
                <EditorPaneHeader title="Properties" />
                {properties}
              </EditorPane>
            </EditorPaneLayout>
          </EditorPaneMain>
          <EditorPane
            rail={false}
            defaultCollapsed
            defaultSize={280}
            id={documentPaneId}
            label="Document as JSON"
            maxSize={480}
            minSize={120}
            side="end"
          >
            <EditorPaneHeader title="Document as JSON" />
            <EditorPaneContent>{json}</EditorPaneContent>
          </EditorPane>
        </EditorPaneLayout>
      ) : (
        <>
          <header className="flex shrink-0 items-center gap-2 border-b px-2 py-1">
            <h1 className="m-0 min-w-0 flex-1 truncate text-sm font-semibold">Layer Editor</h1>
            {exampleTabs}
            <Button
              aria-label="Guide"
              className="size-10"
              size="icon"
              type="button"
              variant="ghost"
              onClick={() => setGuideOpen(true)}
            >
              <CircleHelp aria-hidden="true" />
            </Button>
          </header>
          <IntroLine onOpenGuide={() => setGuideOpen(true)} />
          {/* The panels take the lower part, or the right half of a phone held sideways. */}
          <div className="flex min-h-0 flex-1 flex-col [@media(orientation:landscape)_and_(max-height:540px)]:flex-row">
            <div className="min-h-0 min-w-0 flex-1">{canvas}</div>
            <Tabs
              className="h-[46%] min-h-0 gap-0 border-t [@media(orientation:landscape)_and_(max-height:540px)]:h-auto [@media(orientation:landscape)_and_(max-height:540px)]:w-1/2 [@media(orientation:landscape)_and_(max-height:540px)]:border-t-0 [@media(orientation:landscape)_and_(max-height:540px)]:border-l"
              defaultValue="layers"
            >
              <TabsList aria-label="Panel" className="w-full shrink-0 rounded-none">
                <TabsTrigger className="min-h-10 flex-1" value="layers">
                  Layers
                </TabsTrigger>
                <TabsTrigger className="min-h-10 flex-1" value="properties">
                  Properties
                </TabsTrigger>
                <TabsTrigger className="min-h-10 flex-1" value="json">
                  JSON
                </TabsTrigger>
              </TabsList>
              <TabsContent className="min-h-0 flex-1 overflow-auto p-2" value="layers">
                {layers}
              </TabsContent>
              <TabsContent className="min-h-0 flex-1 overflow-auto" value="properties">
                {properties}
              </TabsContent>
              <TabsContent className="min-h-0 flex-1 overflow-auto p-3" value="json">
                {json}
              </TabsContent>
            </Tabs>
          </div>
        </>
      )}
      <Guide open={guideOpen} onOpenChange={setGuideOpen} />
    </main>
  );
}

function DeletedNotice({ labels, onUndo }: { labels: string[]; onUndo: () => void }) {
  return (
    <div
      className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-md border bg-popover py-1 pr-1 pl-3 text-sm text-popover-foreground shadow-lg"
      role="status"
    >
      <span className="min-w-0 truncate">
        Deleted {labels.length === 1 ? labels[0] : `${labels.length} layers`}
      </span>
      <Button
        className="shrink-0 pointer-coarse:min-h-10"
        size="sm"
        type="button"
        variant="outline"
        onClick={onUndo}
      >
        Undo
      </Button>
    </div>
  );
}

function ShellMessage({ detail, title }: { detail?: string; title: string }) {
  return (
    <main className="grid h-dvh place-items-center bg-background p-4 text-foreground">
      <div className="grid gap-2 text-center" role="status">
        <h1 className="m-0 text-base font-semibold">{title}</h1>
        {detail ? <p className="m-0 text-sm text-muted-foreground">{detail}</p> : null}
      </div>
    </main>
  );
}
