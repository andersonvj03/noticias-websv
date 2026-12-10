import { describe, expect, it } from "vitest";
import { createClassifier, foldText } from "./classify";

const classify = createClassifier();

describe("classify", () => {
  it("folds accents and case", () => {
    expect(foldText("  Régimen   de EXCEPCIÓN ")).toBe("regimen de excepcion");
  });

  it.each([
    ["Capturan a pandilleros en San Miguel durante operativo de la PNC", "seguridad"],
    ["Asamblea Legislativa aprueba reforma a la ley de presupuesto", "politica"],
    ["Remesas crecen 4 % y superan las previsiones del BCR", "economia"],
    ["Onda tropical dejará lluvias intensas por la tarde", "clima"],
    ["Accidente de tránsito en la carretera al Puerto de La Libertad", "transito"],
    ["Minsal confirma aumento de casos de dengue", "salud"],
    ["Inauguran aulas renovadas en centro escolar de Chalatenango", "educacion"],
    ["La Selecta prepara partido amistoso ante Honduras", "deportes"],
    ["FESFUT multa al FAS por quema de pólvora en semifinales", "deportes"],
    ["Festival de música tradicional llena la plaza de Suchitoto", "cultura"],
    ["Bomberos controlan incendio en mercado municipal", "sucesos"],
  ])("«%s» → %s", (title, category) => {
    expect(classify(title, null)).toBe(category);
  });

  it("falls back to otros when nothing matches", () => {
    expect(classify("Vecinos celebran aniversario de la colonia", null)).toBe("otros");
  });

  it("matches whole words only", () => {
    // "ganadería" must not match anything about winning; "busca" is not "bus".
    expect(classify("La ganadería busca nuevos compradores", null)).toBe("otros");
  });

  it("gives the headline more weight than the summary", () => {
    const rules = { rules: { salud: ["hospital"], deportes: ["torneo"] } };
    const custom = createClassifier(rules);
    expect(custom("Torneo benéfico", "a favor del hospital y del hospital")).toBe("deportes");
    expect(custom("Jornada benéfica", "torneo a favor del hospital y del hospital")).toBe("salud");
  });

  it("breaks ties by the order of the rules file", () => {
    const custom = createClassifier({ rules: { politica: ["ley"], economia: ["impuesto"] } });
    expect(custom("Ley de impuesto", null)).toBe("politica");
  });

  it("rejects an invalid rules file", () => {
    expect(() => createClassifier({ rules: { farandula: ["x"] } })).toThrow();
  });
});
