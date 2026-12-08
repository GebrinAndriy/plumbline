import { describe, expect, it } from "vitest";
import { leadAlert } from "./lead-alert";

describe("leadAlert", () => {
  it("sends a message for every request up to the hourly limit", () => {
    expect(leadAlert(1, 20)).toBe("message");
    expect(leadAlert(20, 20)).toBe("message");
  });

  it("then sends one notice and stays quiet for the rest of the hour", () => {
    expect(leadAlert(21, 20)).toBe("pause-notice");
    expect(leadAlert(22, 20)).toBe("none");
    expect(leadAlert(500, 20)).toBe("none");
  });
});
