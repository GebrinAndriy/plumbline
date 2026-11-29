"use client";

import { useFormStatus } from "react-dom";
import { SERVICE_TEMPLATES, type ServiceTemplate } from "@/domain/catalog/service-templates";
import { describeRate } from "@/lib/describe-rule";
import { applyTemplateAction } from "./actions";

export function TemplatePicker() {
  return (
    <section aria-labelledby="templates-title" className="flex flex-col gap-4 rounded-card border border-dashed border-rule bg-surface p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 id="templates-title" className="font-serif text-xl font-medium">
          No services yet
        </h2>
        <p className="text-sm text-muted">
          Start from a ready set with prices, choices and options, then change anything. Or add your own on the right.
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {SERVICE_TEMPLATES.map((template) => (
          <TemplateCard key={template.id} template={template} />
        ))}
      </ul>
    </section>
  );
}

function TemplateCard({ template }: { template: ServiceTemplate }) {
  return (
    <li className="flex flex-col gap-3 rounded-field border border-rule bg-field p-4">
      <h3 className="font-semibold">{template.label}</h3>
      <ul className="flex flex-1 flex-col gap-1 text-sm">
        {template.services.map((service) => (
          <li key={service.name} className="flex justify-between gap-3">
            <span>{service.name}</span>
            <span className="shrink-0 text-muted">{describeRate(service.rule)}</span>
          </li>
        ))}
      </ul>
      <form action={applyTemplateAction}>
        <input type="hidden" name="templateId" value={template.id} />
        <UseButton label={template.label} />
      </form>
    </li>
  );
}

function UseButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={`Use the ${label} template`}
      className="tap-target rounded-field border border-accent px-3 py-1.5 text-sm font-semibold text-accent transition-colors hover:bg-accent hover:text-on-accent disabled:opacity-50"
    >
      {pending ? "Adding…" : "Use this set"}
    </button>
  );
}
