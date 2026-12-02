import { describe, expect, it } from "vitest";
import type { Business } from "@/domain/catalog/catalog";
import { routeBusinessPage } from "./business-page-route";

function catalog(slugs: string[], moved: Record<string, string> = {}) {
  const asked: string[] = [];
  return {
    asked,
    findBusinessBySlug: async (slug: string) => {
      asked.push(slug);
      return slugs.includes(slug) ? ({ slug } as Business) : null;
    },
    findMovedSlug: async (slug: string) => moved[slug] ?? null,
  };
}

describe("routeBusinessPage", () => {
  it("renders a business that has this address", async () => {
    expect(await routeBusinessPage(catalog(["blinds-dublin"]), "blinds-dublin")).toEqual({ kind: "page" });
  });

  it("sends an address a business used before to its current one", async () => {
    expect(await routeBusinessPage(catalog(["dublin-blinds"], { "blinds-dublin": "dublin-blinds" }), "blinds-dublin")).toEqual({
      kind: "moved",
      slug: "dublin-blinds",
    });
  });

  it("reports an address nobody has as missing", async () => {
    expect(await routeBusinessPage(catalog([]), "does-not-exist")).toEqual({ kind: "missing" });
  });

  it.each(["", "a", "Has-Capitals", "-starts-with-hyphen", "x".repeat(41), "has%20space"])(
    "does not ask the database about %j, which cannot be an address",
    async (slug) => {
      const fake = catalog([slug]);
      expect(await routeBusinessPage(fake, slug)).toEqual({ kind: "missing" });
      expect(fake.asked).toEqual([]);
    },
  );
});
