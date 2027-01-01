import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";

import type { LayerEditorSelection } from "./core";
import { createLayerEditorHistory } from "./history";
import { LayerEditorPanel } from "./react";
import { document, maskSelection } from "./react-test-fixtures";

describe("@moritzbrantner/layer-editor React panel render and actions", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("renders groups, layers, and toolbar by default", () => {
    render(<LayerEditorPanel document={document} />);

    expect(screen.getByRole("group", { name: "Content" })).toBeTruthy();
    expect(screen.getByText("Mask")).toBeTruthy();
    expect(screen.getByText("Background")).toBeTruthy();
    expect(screen.getByText("50%")).toBeTruthy();
    expect(screen.getByRole("toolbar")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add layer" })).toBeTruthy();
  });

  test("moves toolbar focus with arrow keys through one tab stop", () => {
    // Focusing a command opens its tooltip, which measures itself.
    vi.stubGlobal(
      "ResizeObserver",
      class {
        disconnect() {}
        observe() {}
        unobserve() {}
      },
    );
    render(<LayerEditorPanel document={document} selection={maskSelection} />);

    const toolbar = screen.getByRole("toolbar", { name: "Layer commands" });
    const addLayer = screen.getByRole("button", { name: "Add layer" });
    const duplicate = screen.getByRole("button", { name: "Duplicate selected layers" });
    const group = screen.getByRole("button", { name: "Group selected layers" });

    expect(toolbar.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    expect(addLayer.getAttribute("tabindex")).toBe("0");
    expect(duplicate.getAttribute("tabindex")).toBe("-1");

    addLayer.focus();
    fireEvent.keyDown(addLayer, { key: "ArrowRight" });
    expect(globalThis.document.activeElement).toBe(duplicate);
    expect(duplicate.getAttribute("tabindex")).toBe("0");

    fireEvent.keyDown(duplicate, { key: "End" });
    expect(globalThis.document.activeElement).toBe(group);

    fireEvent.keyDown(group, { key: "Home" });
    expect(globalThis.document.activeElement).toBe(addLayer);
  });

  test.each([
    { platform: "Linux x86_64", duplicate: "Ctrl+D", moveUp: "Alt+↑" },
    { platform: "MacIntel", duplicate: "⌘D", moveUp: "⌥↑" },
  ])("names shortcuts after the keys of $platform", async ({ platform, duplicate, moveUp }) => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        disconnect() {}
        observe() {}
        unobserve() {}
      },
    );
    const platformSpy = vi.spyOn(window.navigator, "platform", "get").mockReturnValue(platform);
    render(<LayerEditorPanel document={document} selection={maskSelection} />);

    const button = screen.getByRole("button", { name: "Duplicate selected layers" });
    expect(button.getAttribute("aria-keyshortcuts")).toBe("Control+D Meta+D");
    fireEvent.focus(button);
    expect((await screen.findAllByText(duplicate)).length).toBeGreaterThan(0);
    fireEvent.focus(screen.getByRole("button", { name: "Move Mask up" }));
    expect((await screen.findAllByText(`Move layer up (${moveUp})`)).length).toBeGreaterThan(0);
    platformSpy.mockRestore();
  });

  test("respects toolbar and menu feature flags", () => {
    render(
      <LayerEditorPanel
        document={document}
        features={{ groupMenus: false, layerMenus: false, toolbar: false }}
      />,
    );

    expect(screen.getByText("Content")).toBeTruthy();
    expect(screen.getByText("Mask")).toBeTruthy();
    expect(screen.queryByRole("toolbar")).toBeNull();
    expect(screen.queryByRole("button", { name: "Layer menu Mask" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Group menu Content" })).toBeNull();
  });

  test("emits selection changes", () => {
    const onSelectionChange = vi.fn();
    render(<LayerEditorPanel document={document} onSelectionChange={onSelectionChange} />);

    fireEvent.click(screen.getByText("Mask"));

    expect(onSelectionChange).toHaveBeenCalledWith({
      layerIds: ["mask"],
      primaryLayerId: "mask",
    });
  });

  test("adds layers with the creation hook", () => {
    const onDocumentChange = vi.fn();
    const onSelectionChange = vi.fn();
    render(
      <LayerEditorPanel
        createLayer={({ existingIds }) => ({
          id: existingIds.has("custom") ? "custom-2" : "custom",
          kind: "custom",
          label: "Custom",
        })}
        document={document}
        onDocumentChange={onDocumentChange}
        onSelectionChange={onSelectionChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add layer" }));

    expect(onDocumentChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        layers: expect.arrayContaining([expect.objectContaining({ id: "custom" })]),
      }),
    );
    expect(onSelectionChange).toHaveBeenLastCalledWith({
      layerIds: ["custom"],
      primaryLayerId: "custom",
    });
  });

  test("duplicates selected layers from the toolbar", () => {
    const onDocumentChange = vi.fn();
    const onSelectionChange = vi.fn();
    render(
      <LayerEditorPanel
        document={document}
        selection={maskSelection}
        onDocumentChange={onDocumentChange}
        onSelectionChange={onSelectionChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Duplicate selected layers" }));

    expect(onDocumentChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        layers: [
          expect.objectContaining({ id: "background" }),
          expect.objectContaining({ id: "mask" }),
          expect.objectContaining({ id: "mask-copy" }),
        ],
      }),
    );
    expect(onSelectionChange).toHaveBeenLastCalledWith({
      layerIds: ["mask-copy"],
      primaryLayerId: "mask-copy",
    });
  });

  test("deletes selected layers and normalizes selection", () => {
    const onDocumentChange = vi.fn();
    const onSelectionChange = vi.fn();
    render(
      <LayerEditorPanel
        document={document}
        selection={maskSelection}
        onDocumentChange={onDocumentChange}
        onSelectionChange={onSelectionChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Delete selected layers" }));

    expect(onDocumentChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        groups: undefined,
        layers: [expect.objectContaining({ id: "background" })],
      }),
    );
    expect(onSelectionChange).toHaveBeenLastCalledWith({
      layerIds: ["background"],
      primaryLayerId: "background",
    });
  });

  test("groups selected layers from the toolbar", () => {
    const onDocumentChange = vi.fn();
    const onSelectionChange = vi.fn();
    render(
      <LayerEditorPanel
        document={{ layers: document.layers }}
        selection={{ layerIds: ["background", "mask"], primaryLayerId: "background" }}
        onDocumentChange={onDocumentChange}
        onSelectionChange={onSelectionChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Group selected layers" }));

    expect(onDocumentChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        groups: [expect.objectContaining({ id: "group", layerIds: ["background", "mask"] })],
      }),
    );
    expect(onSelectionChange).toHaveBeenLastCalledWith({
      groupIds: ["group"],
      layerIds: ["background", "mask"],
      primaryLayerId: "mask",
    });
  });

  test("shows built-in layer menu actions and custom layer actions", () => {
    const onDocumentChange = vi.fn();
    render(
      <LayerEditorPanel
        document={document}
        renderLayerActions={({ layer }) => <div role="menuitem">Custom action {layer.label}</div>}
        onDocumentChange={onDocumentChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Layer menu Mask" }));

    expect(screen.getByRole("menuitem", { name: "Rename" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Duplicate" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Delete" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Custom action Mask" })).toBeTruthy();

    fireEvent.click(screen.getByRole("menuitem", { name: "Hide" }));
    expect(onDocumentChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        layers: expect.arrayContaining([expect.objectContaining({ id: "mask", visible: false })]),
      }),
    );
  });

  test("renames layers by double clicking the label", () => {
    const onDocumentChange = vi.fn();
    render(<LayerEditorPanel document={document} onDocumentChange={onDocumentChange} />);

    fireEvent.doubleClick(screen.getByText("Mask"));
    fireEvent.change(screen.getByRole("textbox", { name: "Rename Mask" }), {
      target: { value: "Clip Mask" },
    });
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Rename Mask" }), { key: "Enter" });

    expect(onDocumentChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        layers: expect.arrayContaining([
          expect.objectContaining({ id: "mask", label: "Clip Mask" }),
        ]),
      }),
    );
  });

  test("supports group menu actions", () => {
    const onDocumentChange = vi.fn();
    render(<LayerEditorPanel document={document} onDocumentChange={onDocumentChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Group menu Content" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Ungroup" }));
    expect(onDocumentChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        groups: undefined,
        layers: expect.arrayContaining([
          expect.objectContaining({ id: "mask", parentGroupId: undefined }),
        ]),
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Group menu Content" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete group only" }));
    expect(onDocumentChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        groups: undefined,
        layers: expect.arrayContaining([expect.objectContaining({ id: "mask" })]),
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Group menu Content" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete group and layers" }));
    expect(onDocumentChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        groups: undefined,
        layers: [expect.objectContaining({ id: "background" })],
      }),
    );
  });

  test("collapses and expands groups", () => {
    function StatefulPanel() {
      const [state, setState] = useState(document);
      return <LayerEditorPanel document={state} onDocumentChange={setState} />;
    }

    render(<StatefulPanel />);

    fireEvent.click(screen.getByRole("button", { name: "Collapse Content" }));
    expect(screen.queryByText("Mask")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Expand Content" }));
    expect(screen.getByText("Mask")).toBeTruthy();
  });

  test("history controls call history and document handlers", () => {
    const history = createLayerEditorHistory(document);
    const onDocumentChange = vi.fn();
    const onHistoryChange = vi.fn();
    render(
      <LayerEditorPanel
        document={document}
        features={{ historyControls: true }}
        history={history}
        onDocumentChange={onDocumentChange}
        onHistoryChange={onHistoryChange}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add layer" }));

    expect(onHistoryChange).toHaveBeenCalledTimes(1);
    expect(onDocumentChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        layers: expect.arrayContaining([expect.objectContaining({ id: "layer" })]),
      }),
    );
  });

  test("Undo selects the layer it restores, and Redo what the edit selected", () => {
    function Host() {
      const [history, setHistory] = useState(() => createLayerEditorHistory(document));
      const [selection, setSelection] = useState<LayerEditorSelection>(maskSelection);
      return (
        <LayerEditorPanel
          document={history.present}
          features={{ historyControls: true }}
          history={history}
          selection={selection}
          onHistoryChange={setHistory}
          onSelectionChange={setSelection}
        />
      );
    }
    const selectedRow = (label: string) =>
      screen.getByText(label).closest('[role="treeitem"]')?.getAttribute("aria-selected");
    render(<Host />);
    expect(selectedRow("Mask")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Delete selected layers" }));
    expect(screen.queryByText("Mask")).toBeNull();
    expect(selectedRow("Background")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(selectedRow("Mask")).toBe("true");
    expect(selectedRow("Background")).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    expect(screen.queryByText("Mask")).toBeNull();
    expect(selectedRow("Background")).toBe("true");
  });

  test("read-only panel disables mutation controls", () => {
    const onDocumentChange = vi.fn();
    render(
      <LayerEditorPanel
        document={document}
        selection={maskSelection}
        readOnly={true}
        onDocumentChange={onDocumentChange}
      />,
    );

    const addButton = screen.getByRole("button", { name: "Add layer" });
    const hideButton = screen.getByRole("button", { name: "Hide Mask" });
    expect((addButton as HTMLButtonElement).disabled).toBe(true);
    expect((hideButton as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(addButton);
    fireEvent.keyDown(screen.getByText("Mask").closest('[role="treeitem"]') as Element, {
      key: "Delete",
    });

    expect(onDocumentChange).not.toHaveBeenCalled();
  });
});
