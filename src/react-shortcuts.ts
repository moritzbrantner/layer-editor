/**
 * A shortcut as an `aria-keyshortcuts` value, which has no `Mod`: `Mod+D` is
 * `Control+D Meta+D`, since both keys match.
 */
export function toAriaKeyShortcuts(shortcut: string) {
  return shortcut.includes("Mod")
    ? ["Control", "Meta"].map((modifier) => shortcut.replace("Mod", modifier)).join(" ")
    : shortcut;
}
