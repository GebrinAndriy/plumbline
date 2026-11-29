import type { Service } from "../pricing/types";

export type TemplateService = Omit<Service, "id">;

export type ServiceTemplate = { id: string; label: string; services: TemplateService[] };

// Starting prices only: the owner sees them on the services page and edits them before sharing the link.
export const SERVICE_TEMPLATES: readonly ServiceTemplate[] = [
  {
    id: "blinds",
    label: "Blinds and curtains",
    services: [
      {
        name: "Roller blinds",
        rule: { kind: "per_area", ratePerSqm: 5_500, minimumTotal: 9_000 },
        choices: [
          {
            id: "fabric",
            label: "Fabric",
            options: [
              { id: "standard", label: "Standard", kind: "rate", amount: 0 },
              { id: "blackout", label: "Blackout", kind: "rate", amount: 1_500 },
              { id: "thermal", label: "Thermal", kind: "rate", amount: 2_000 },
            ],
          },
        ],
        surcharges: [
          { id: "installation", label: "Installation", kind: "flat", amount: 3_500 },
          { id: "motor", label: "Motorised", kind: "flat", amount: 12_000 },
        ],
      },
      {
        name: "Curtain rail",
        rule: { kind: "per_length", ratePerMetre: 2_800, minimumTotal: 6_000 },
        surcharges: [{ id: "installation", label: "Installation", kind: "flat", amount: 2_500 }],
      },
    ],
  },
  {
    id: "cleaning",
    label: "Cleaning",
    services: [
      {
        name: "Home cleaning",
        rule: { kind: "per_hour", ratePerHour: 3_200, minimumHours: 2 },
        choices: [
          {
            id: "type",
            label: "Cleaning type",
            options: [
              { id: "regular", label: "Regular", kind: "rate", amount: 0 },
              { id: "deep", label: "Deep clean", kind: "rate", amount: 800 },
            ],
          },
        ],
        surcharges: [
          { id: "weekend", label: "Weekend visit", kind: "percent", percent: 20 },
          { id: "supplies", label: "We bring supplies", kind: "flat", amount: 1_000 },
        ],
      },
      { name: "Oven cleaning", rule: { kind: "fixed", price: 8_500 }, surcharges: [] },
    ],
  },
  {
    id: "handyman",
    label: "Handyman",
    services: [
      {
        name: "Handyman visit",
        rule: { kind: "per_hour", ratePerHour: 4_500, minimumHours: 1 },
        surcharges: [{ id: "urgent", label: "Same-day visit", kind: "percent", percent: 25 }],
      },
      { name: "Furniture assembly", rule: { kind: "fixed", price: 4_000 }, surcharges: [] },
      {
        name: "TV wall mounting",
        rule: { kind: "fixed", price: 7_900 },
        surcharges: [{ id: "cables", label: "Hide the cables", kind: "flat", amount: 3_000 }],
      },
    ],
  },
  {
    id: "painting",
    label: "Painting",
    services: [
      {
        name: "Wall painting",
        rule: { kind: "per_area", ratePerSqm: 900, minimumTotal: 15_000 },
        choices: [
          {
            id: "coats",
            label: "Coats",
            options: [
              { id: "one", label: "One coat", kind: "rate", amount: 0 },
              { id: "two", label: "Two coats", kind: "rate", amount: 400 },
            ],
          },
        ],
        surcharges: [],
      },
      { name: "Skirting painting", rule: { kind: "per_length", ratePerMetre: 600, minimumTotal: 5_000 }, surcharges: [] },
    ],
  },
];

export function findTemplate(id: string): ServiceTemplate | null {
  return SERVICE_TEMPLATES.find((template) => template.id === id) ?? null;
}
