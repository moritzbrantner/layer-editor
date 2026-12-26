import { useSyncExternalStore } from "react";

import { exampleKeys, type ExampleKey } from "./example-types";

const wideQuery = "(min-width: 1024px)";

/** Whether the panels fit beside the canvas. */
export function useWideWindow() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(wideQuery);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(wideQuery).matches,
  );
}

function readExample(): ExampleKey {
  const name = new URLSearchParams(window.location.search).get("example");
  return exampleKeys.find((key) => key === name) ?? "geojson";
}

/** The open example is part of the address, so it can be linked to and survives a reload. */
export function useExampleInAddress() {
  const example = useSyncExternalStore((onChange) => {
    window.addEventListener("popstate", onChange);
    return () => window.removeEventListener("popstate", onChange);
  }, readExample);

  const openExample = (key: ExampleKey) => {
    // The tabs report a click twice, on press and on focus.
    if (key === readExample()) {
      return;
    }

    const url = new URL(window.location.href);
    url.searchParams.set("example", key);
    window.history.pushState(null, "", url);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  return [example, openExample] as const;
}
