/** News categories. Must match the `category` enum in the database (see spec/constitution/tech-stack.md). */
export const CATEGORIES = [
  { slug: "seguridad", label: "Seguridad" },
  { slug: "politica", label: "Política" },
  { slug: "economia", label: "Economía" },
  { slug: "clima", label: "Clima" },
  { slug: "transito", label: "Tránsito" },
  { slug: "salud", label: "Salud" },
  { slug: "educacion", label: "Educación" },
  { slug: "deportes", label: "Deportes" },
  { slug: "cultura", label: "Cultura" },
  { slug: "sucesos", label: "Sucesos" },
  { slug: "otros", label: "Otros" },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]["slug"];

/** CSS variable holding the category color (defined in globals.css). */
export function categoryColorVar(slug: CategorySlug): string {
  return `var(--color-cat-${slug})`;
}
