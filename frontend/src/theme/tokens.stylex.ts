import * as stylex from "@stylexjs/stylex"

export const color = stylex.defineVars({
  bgApp: "#F4F5F7",
  surface: "#FFFFFF",
  surfaceSunken: "#FBFCFC",
  surfaceMuted: "#EEF1F4",
  surfaceHover: "#F8FAFA",
  border: "#E3E6EA",
  borderStrong: "#CBD1D8",
  borderControl: "#7C8591",
  focusRing: "#0F766E",
  divider: "#EEF0F2",
  textPrimary: "#15181D",
  textSecondary: "#3A424C",
  textMuted: "#59616B",
  textDisabled: "#8A929C",
  onAccent: "#FFFFFF",
  accent: "#0F766E",
  accentHover: "#115E59",
  accentSoft: "#E6F4F1",
  accentSoftText: "#0B5F58",
  accentHighlight: "#BFE6DE",
  ai: "#1D4ED8",
  aiSoft: "#EAF0FE",
  warnSoft: "#FDF0E6",
  warnText: "#92400E",
})

export const space = stylex.defineVars({
  s1: "4px",
  s2: "8px",
  s3: "12px",
  s4: "16px",
  s5: "20px",
  s6: "24px",
  s8: "32px",
})

export const radius = stylex.defineVars({
  sm: "6px",
  md: "8px",
  lg: "10px",
  xl: "14px",
  pill: "999px",
})

export const font = stylex.defineVars({
  ui: "'Inter Variable', system-ui, sans-serif",
  display: "'Space Grotesk', 'Inter Variable', sans-serif",
  xs: "11px",
  sm: "12px",
  md: "13px",
  base: "14px",
  lg: "15px",
  xl: "18px",
  xxl: "20px",
  hero: "40px",
  lineHeight: "1.45",
})
