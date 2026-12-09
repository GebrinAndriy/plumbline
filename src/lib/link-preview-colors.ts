// Satori cannot read CSS variables, so link-preview images repeat the theme colors here.
export const PREVIEW_COLORS = {
  paper: "#f6f3ee",
  receipt: "#fffdf9",
  ink: "#1a1a1a",
  muted: "#6b6760",
  rule: "#e3ded5",
} as const;

export const PREVIEW_DARK_COLORS = {
  paper: "#161412",
  ink: "#f2ede5",
  muted: "#aaa398",
  rule: "#33302b",
  accent: "#f08a4b",
} as const;
