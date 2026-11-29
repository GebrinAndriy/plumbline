import type { QuoteInput } from "@/domain/pricing/types";
import { assertNever } from "@/lib/assert-never";
import { MARKET } from "@/lib/market";

const decimal = new Intl.NumberFormat(MARKET.locale, { maximumFractionDigits: 2 });

export function describeInput(input: QuoteInput): string {
  switch (input.kind) {
    case "per_area":
      return `${input.quantity > 1 ? `${input.quantity} × ` : ""}${input.widthCm} × ${input.heightCm} cm`;
    case "per_length":
      return `${input.quantity > 1 ? `${input.quantity} × ` : ""}${input.lengthCm} cm`;
    case "per_hour":
      return `${decimal.format(input.hours)} h`;
    case "fixed":
      return `${input.quantity} pcs`;
    default:
      return assertNever(input);
  }
}
