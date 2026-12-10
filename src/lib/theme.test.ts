import { describe, expect, it } from "vitest";
import { getEffectiveTheme, isTheme, nextTheme } from "./theme";

function rootWith(theme?: string): HTMLElement {
  const el = document.createElement("html");
  if (theme) el.dataset.theme = theme;
  return el;
}

describe("theme", () => {
  it("defaults to dark when nothing is saved and the system has no light preference", () => {
    expect(getEffectiveTheme(rootWith(), false)).toBe("dark");
  });

  it("follows the system light preference when nothing is saved", () => {
    expect(getEffectiveTheme(rootWith(), true)).toBe("light");
  });

  it("an explicit choice wins over the system preference", () => {
    expect(getEffectiveTheme(rootWith("dark"), true)).toBe("dark");
    expect(getEffectiveTheme(rootWith("light"), false)).toBe("light");
  });

  it("ignores invalid saved values", () => {
    expect(getEffectiveTheme(rootWith("sepia"), false)).toBe("dark");
    expect(isTheme("sepia")).toBe(false);
  });

  it("toggles between dark and light", () => {
    expect(nextTheme("dark")).toBe("light");
    expect(nextTheme("light")).toBe("dark");
  });
});
