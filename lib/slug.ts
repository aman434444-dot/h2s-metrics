export const BASE_PATH = "/growthmetrics";

/** "Main Project" -> "main-project". Returns "" if the name has no letters/numbers. */
export function slugBase(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function slugify(name: string, id: number) {
  return slugBase(name) || `project-${id}`;
}
