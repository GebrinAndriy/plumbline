import type { CatalogRepository } from "@/domain/catalog/catalog";

export type BusinessPageRoute = { kind: "page" } | { kind: "moved"; slug: string } | { kind: "missing" };

// The same shape the sign-up form accepts; anything else cannot be a page, so the database is not asked.
const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;

export async function routeBusinessPage(
  catalog: Pick<CatalogRepository, "findBusinessBySlug" | "findMovedSlug">,
  slug: string,
): Promise<BusinessPageRoute> {
  if (!SLUG.test(slug)) return { kind: "missing" };
  if (await catalog.findBusinessBySlug(slug)) return { kind: "page" };
  const moved = await catalog.findMovedSlug(slug);
  return moved ? { kind: "moved", slug: moved } : { kind: "missing" };
}
