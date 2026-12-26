"use client";

import { useRef } from "react";

/**
 * Starts a rename once the menu has closed. The menu gives focus back to its button when it closes,
 * which would take it from a name field opened earlier.
 */
export function useMenuRename(beginRename: () => void) {
  const requested = useRef(false);

  return {
    onCloseAutoFocus: (event: Event) => {
      if (requested.current) {
        requested.current = false;
        event.preventDefault();
        beginRename();
      }
    },
    requestRename: () => {
      requested.current = true;
    },
  };
}
