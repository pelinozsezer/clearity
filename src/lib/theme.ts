export type Theme = "light" | "dark";

const KEY = "clearity-theme";

// Storage can be blocked inside the Apps Script iframe; the toggle still works without it.
function stored(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** The saved choice, or the system preference. */
export const initialTheme = (): Theme => {
  const saved = stored();
  if (saved === "light" || saved === "dark") return saved;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
};

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}

export function saveTheme(theme: Theme) {
  applyTheme(theme);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Not remembered after reload.
  }
}
