export const colors = {
  bg: "#0A0A0A",
  surface: "#141414",
  surfaceElevated: "#1C1C1C",
  textPrimary: "#FFFFFF",
  textSecondary: "#A3A3A3",
  textTertiary: "#737373",
  textInverse: "#000000",
  accent: "#00FFCC",
  accentHover: "#33FFD6",
  secondary: "#FF007F",
  secondaryHover: "#FF3399",
  pending: "#FFC107",
  inProgress: "#00FFCC",
  completed: "#10B981",
  error: "#FF3B30",
  border: "rgba(255, 255, 255, 0.1)",
  borderStrong: "rgba(255, 255, 255, 0.2)",
  borderFocus: "#00FFCC",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 4,
  md: 8,
  lg: 12,
  full: 9999,
};

export const typography = {
  h1: { fontSize: 32, lineHeight: 40, letterSpacing: -1, fontWeight: "800" as const },
  h2: { fontSize: 24, lineHeight: 32, letterSpacing: -0.5, fontWeight: "700" as const },
  h3: { fontSize: 20, lineHeight: 28, fontWeight: "600" as const },
  bodyLarge: { fontSize: 16, lineHeight: 24, fontWeight: "500" as const },
  body: { fontSize: 14, lineHeight: 20, fontWeight: "400" as const },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "600" as const,
    textTransform: "uppercase" as const,
    letterSpacing: 1,
  },
};

export const statusMeta: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: "Pendiente", color: "#FFC107", bg: "rgba(255,193,7,0.12)" },
  in_progress: { label: "En Curso", color: "#00FFCC", bg: "rgba(0,255,204,0.12)" },
  completed: { label: "Completado", color: "#10B981", bg: "rgba(16,185,129,0.12)" },
};
