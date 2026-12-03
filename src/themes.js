// Colour themes. Each sets the CSS variables the stylesheets use; the shared
// tokens.css (navy, the suite's look) stays as the fallback underneath.
// Macro colours are the same in every light theme and every dark theme, so
// protein/carbs/fat keep their meaning whichever theme is on.

const LIGHT_BASE = {
  "--danger": "#B3261E",
  "--ok": "#2E7D46",
  "--mac-protein": "#D9694A",
  "--mac-carbs": "#C9962B",
  "--mac-fat": "#7E8F34",
  "--shadow": "0 2px 10px rgba(80, 55, 30, 0.08)",
  "--scrim": "rgba(30, 22, 15, 0.45)",
};
const DARK_BASE = {
  "--danger": "#F2817A",
  "--ok": "#7FCB8F",
  "--mac-protein": "#EE8A6C",
  "--mac-carbs": "#E3B552",
  "--mac-fat": "#AEBD5E",
  "--shadow": "none",
  "--scrim": "rgba(0, 0, 0, 0.6)",
};

// bg, surface (cards), soft (chips, tracks behind), line (dividers), text,
// muted, primary (main buttons), onPrimary, link, amber ("past your target").
const T = (id, name, mode, c) => ({ id, name, mode, c });

export const THEMES = [
  T("market-morning", "Market morning", "light", { bg: "#FBF6EE", surface: "#FFFFFF", soft: "#F2EADC", line: "#EDE4D6", text: "#2B231D", muted: "#6B5E53", primary: "#3E7A4C", onPrimary: "#FFFFFF", link: "#2F6A3E", amber: "#A8661A" }),
  T("citrus-grove", "Citrus grove", "light", { bg: "#FFF8E6", surface: "#FFFFFF", soft: "#F6EBCB", line: "#EFE3C2", text: "#26231A", muted: "#665E48", primary: "#1F6B66", onPrimary: "#FFFFFF", link: "#1A5F5A", amber: "#A35F12" }),
  T("berry-yogurt", "Berry yogurt", "light", { bg: "#FCF3F4", surface: "#FFFFFF", soft: "#F3E3E7", line: "#EEDDE1", text: "#2E2228", muted: "#6E5A63", primary: "#7B3B6B", onPrimary: "#FFFFFF", link: "#6E3260", amber: "#A25E18" }),
  T("sea-salt", "Sea salt", "light", { bg: "#F1F5F3", surface: "#FFFFFF", soft: "#E1EAE6", line: "#DCE5E1", text: "#1F2A2A", muted: "#55625F", primary: "#2C5F7C", onPrimary: "#FFFFFF", link: "#245570", amber: "#9C5F16" }),
  T("market-evening", "Market evening", "dark", { bg: "#1B1713", surface: "#26201A", soft: "#312921", line: "#342C24", text: "#F4ECE1", muted: "#B9AB9A", primary: "#82C48F", onPrimary: "#14210F", link: "#9AD3A5", amber: "#F0A848" }),
  T("warm-kitchen", "Warm kitchen", "dark", { bg: "#17110D", surface: "#221A15", soft: "#2E241D", line: "#30261F", text: "#F6EBDC", muted: "#BDAE9C", primary: "#E86A3C", onPrimary: "#1A0D06", link: "#F4A274", amber: "#F3B04E" }),
  T("olive-night", "Olive night", "dark", { bg: "#14170F", surface: "#1E2318", soft: "#2A3022", line: "#2C3225", text: "#F1EEDD", muted: "#B3B19A", primary: "#E2B84A", onPrimary: "#1D1705", link: "#EBC86A", amber: "#F2A65A" }),
  T("fig-and-plum", "Fig and plum", "dark", { bg: "#1A1220", surface: "#251A2D", soft: "#31233B", line: "#33253D", text: "#F5EAF2", muted: "#BBA8B8", primary: "#E48DB0", onPrimary: "#2A0F1C", link: "#EFA6C3", amber: "#F2AE55" }),
  T("midnight-tea", "Midnight tea", "dark", { bg: "#0F1A19", surface: "#172524", soft: "#203332", line: "#22302F", text: "#E8F1EE", muted: "#A2B5B0", primary: "#7FD1B9", onPrimary: "#0B231C", link: "#97DCC8", amber: "#F0AE52" }),
];

export const APPEARANCE_DEFAULT = { mode: "system", light: "market-morning", dark: "market-evening" };

export function cleanAppearance(a) {
  const ok = (id, mode) => THEMES.some((t) => t.id === id && t.mode === mode);
  const src = a && typeof a === "object" ? a : {};
  return {
    mode: ["system", "light", "dark"].includes(src.mode) ? src.mode : APPEARANCE_DEFAULT.mode,
    light: ok(src.light, "light") ? src.light : APPEARANCE_DEFAULT.light,
    dark: ok(src.dark, "dark") ? src.dark : APPEARANCE_DEFAULT.dark,
  };
}

export function themeById(id) {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

export function systemPrefersDark() {
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

export function resolveTheme(appearance, prefersDark = systemPrefersDark()) {
  const a = cleanAppearance(appearance);
  const dark = a.mode === "dark" || (a.mode === "system" && prefersDark);
  return themeById(dark ? a.dark : a.light);
}

export function themeVars(theme) {
  const c = theme.c;
  return {
    ...(theme.mode === "dark" ? DARK_BASE : LIGHT_BASE),
    "--bg": c.bg,
    "--surface": c.surface,
    "--surface2": c.soft,
    "--border": c.line,
    "--text": c.text,
    "--muted": c.muted,
    "--accent": c.primary,
    "--accent-ink": c.onPrimary,
    "--accent2": c.link,
    "--gold": c.amber,
    "--amber": c.amber,
    "--track": c.soft,
  };
}

export function applyTheme(theme) {
  const root = document.documentElement;
  for (const [k, v] of Object.entries(themeVars(theme))) root.style.setProperty(k, v);
  root.style.colorScheme = theme.mode;
  root.dataset.theme = theme.id;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme.c.bg);
}
