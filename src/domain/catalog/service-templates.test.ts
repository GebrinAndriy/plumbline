import { describe, expect, it } from "vitest";
import { validateService } from "../pricing/validate-service";
import { SERVICE_TEMPLATES, findTemplate } from "./service-templates";

describe("service templates", () => {
  it.each(SERVICE_TEMPLATES.map((t) => [t.label, t] as const))("%s holds valid services with distinct names", (_label, template) => {
    for (const service of template.services) expect(() => validateService({ id: "template", ...service })).not.toThrow();
    const names = template.services.map((service) => service.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("has distinct ids and finds a template only by a known one", () => {
    const ids = SERVICE_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(findTemplate("cleaning")?.label).toBe("Cleaning");
    expect(findTemplate("__proto__")).toBeNull();
  });
});
