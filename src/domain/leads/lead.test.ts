import { describe, expect, it } from "vitest";
import { LEAD_RETENTION_MONTHS, leadRetentionCutoff } from "./lead";

describe("leadRetentionCutoff", () => {
  it("goes back the retention period in whole months", () => {
    expect(LEAD_RETENTION_MONTHS).toBe(24);
    expect(leadRetentionCutoff(new Date("2026-11-30T03:00:00Z"))).toEqual(new Date("2024-11-30T03:00:00Z"));
  });
});
