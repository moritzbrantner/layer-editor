import type { LayerEditorBlendMode } from "@moritzbrantner/layer-editor";

export const blendModeLabels: Record<LayerEditorBlendMode, string> = {
  normal: "Normal",
  multiply: "Multiply",
  screen: "Screen",
  overlay: "Overlay",
  darken: "Darken",
  lighten: "Lighten",
  "color-dodge": "Color dodge",
  "color-burn": "Color burn",
  "hard-light": "Hard light",
  "soft-light": "Soft light",
  difference: "Difference",
  exclusion: "Exclusion",
};

export const blendModeGroups: ReadonlyArray<{
  label: string;
  modes: readonly LayerEditorBlendMode[];
}> = [
  { label: "Covers", modes: ["normal"] },
  { label: "Darker", modes: ["multiply", "darken", "color-burn"] },
  { label: "Lighter", modes: ["screen", "lighten", "color-dodge"] },
  { label: "More contrast", modes: ["overlay", "soft-light", "hard-light"] },
  { label: "Inverted", modes: ["difference", "exclusion"] },
];

export const blendModeHints: Record<LayerEditorBlendMode, string> = {
  normal: "Covers what is underneath.",
  multiply: "Darkens what is underneath. White has no effect.",
  screen: "Lightens what is underneath. Black has no effect.",
  overlay: "Makes dark areas darker and light areas lighter.",
  darken: "Keeps the darker of the two colors.",
  lighten: "Keeps the lighter of the two colors.",
  "color-dodge": "Brightens strongly. Black has no effect.",
  "color-burn": "Darkens strongly. White has no effect.",
  "hard-light": "Like Overlay, but this layer decides what gets darker or lighter.",
  "soft-light": "A gentler Overlay.",
  difference: "Shows how far the two colors are apart. Equal colors turn black.",
  exclusion: "Like Difference, with less contrast.",
};
