import { describe, expect, it } from "vitest";
import { slugify } from "./slug";

describe("slugify", () => {
  it("removes accents and ñ, lowercases and joins words with dashes", () => {
    expect(slugify("Cabañas")).toBe("cabanas");
    expect(slugify("San Salvador Centro")).toBe("san-salvador-centro");
    expect(slugify("Concepción de Ataco")).toBe("concepcion-de-ataco");
  });

  it("trims leading and trailing separators", () => {
    expect(slugify("  ¿Usulután?  ")).toBe("usulutan");
  });
});
