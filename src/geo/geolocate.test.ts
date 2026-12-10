// @vitest-environment node
import { describe, expect, it } from "vitest";
import { evaluate, loadLabeled, THRESHOLDS } from "./eval/evaluate";
import { getGeolocator } from "./geolocate";

const geolocate = getGeolocator();
const at = (title: string, summary: string | null = null) => {
  const r = geolocate(title, summary);
  return r.level === "nacional" ? "nacional" : `${r.level} ${r.code}`;
};

describe("geolocalizador: casos ambiguos (spec 005)", () => {
  it("«San Miguel» solo sube al departamento; con «ciudad de» o un distrito baja de nivel", () => {
    expect(at("Capturan a dos pandilleros en San Miguel")).toBe("departamento SLV.009");
    expect(at("Lluvias inundan calles de la ciudad de San Miguel")).toBe(
      "distrito SLV.009.001.005",
    );
    expect(at("Accidente en Chinameca, San Miguel")).toBe("distrito SLV.009.003.001");
    expect(at("Feria en el departamento de San Miguel")).toBe("departamento SLV.009");
  });

  it("«La Unión», «Santa Ana» y «San Vicente» se resuelven igual", () => {
    expect(at("Pescadores de La Unión piden apoyo")).toBe("departamento SLV.007");
    expect(at("Llegan grúas al Puerto de La Unión")).toBe("distrito SLV.007.002.004");
    expect(at("Obras viales en Santa Ana Centro")).toBe("municipio SLV.012.001");
    expect(at("Festival en San Vicente")).toBe("departamento SLV.011");
  });

  it("los nombres repetidos solo cuentan junto a su departamento", () => {
    expect(at("Celebran fiestas en El Rosario")).toBe("nacional");
    expect(at("Celebran fiestas en El Rosario, Cuscatlán")).toBe("distrito SLV.004.002.004");
    expect(at("Protestas en San José contra el gobierno de Chaves", "Costa Rica")).toBe("nacional");
  });

  it("ignora equipos de fútbol, personas y frases que no son lugares", () => {
    expect(at("Isidro Metapán vence al FAS en la semifinal")).toBe("nacional");
    expect(at("Santa Tecla FC ficha a un delantero")).toBe("nacional");
    expect(at("Aniversario de los Acuerdos de Paz")).toBe("nacional");
    expect(at("Devotos de la Virgen de Guadalupe peregrinan")).toBe("nacional");
    expect(at("En una sociedad obsesionada con la apariencia")).toBe("nacional");
  });

  it("San Salvador como sede de instituciones nacionales es nacional", () => {
    expect(at("Asamblea Legislativa aprueba préstamo en San Salvador")).toBe("nacional");
    expect(at("Nuevo albergue en San Salvador para personas sin hogar")).toBe(
      "departamento SLV.010",
    );
  });

  it("dos departamentos parecidos en peso ⇒ nacional", () => {
    expect(at("Lluvias en Santa Ana y Usulután")).toBe("nacional");
  });

  it("reconoce variantes y lugares de interés", () => {
    expect(at("Tiroteo en Soya deja dos heridos")).toBe("distrito SLV.010.002.003");
    expect(at("Turistas llenan El Tunco")).toBe("distrito SLV.005.002.004");
    expect(at("Nuevo traslado de reos al CECOT")).toBe("distrito SLV.011.002.004");
  });

  it("devuelve confianza entre 0.6 y 1 para lo que pone en el mapa", () => {
    const r = geolocate("Capturan a mujer en Cojutepeque", null);
    expect(r.confidence).toBeGreaterThanOrEqual(0.6);
    expect(r.confidence).toBeLessThanOrEqual(1);
  });
});

describe("evaluación con titulares reales etiquetados (src/geo/eval/labeled.jsonl)", () => {
  it("cumple los umbrales del spec", () => {
    const report = evaluate(loadLabeled(), geolocate);
    expect(report.total).toBeGreaterThanOrEqual(THRESHOLDS.minItems);
    expect(report.precision).toBeGreaterThanOrEqual(THRESHOLDS.minPrecision);
    expect(report.departmentErrorRate).toBeLessThan(THRESHOLDS.maxDepartmentErrorRate);
  });
});
