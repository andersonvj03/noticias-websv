export type Theme = "dark" | "light";

export const THEME_STORAGE_KEY = "nisv-theme";

/**
 * Inline script run before first paint so the saved theme is applied
 * without a flash. Kept tiny and dependency-free on purpose.
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="dark"||t==="light"){document.documentElement.dataset.theme=t}}catch(e){}})();`;

export function isTheme(value: unknown): value is Theme {
  return value === "dark" || value === "light";
}

/** Theme actually shown: explicit choice first, then system preference, dark by default. */
export function getEffectiveTheme(root: HTMLElement, prefersLight: boolean): Theme {
  const explicit = root.dataset.theme;
  if (isTheme(explicit)) return explicit;
  return prefersLight ? "light" : "dark";
}

export function nextTheme(current: Theme): Theme {
  return current === "dark" ? "light" : "dark";
}
