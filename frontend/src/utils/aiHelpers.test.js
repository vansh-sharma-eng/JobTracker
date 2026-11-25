import { describe, it, expect, vi, beforeEach } from "vitest";

const toastFn = vi.fn();
toastFn.success = vi.fn();
vi.mock("react-hot-toast", () => ({ default: toastFn }));

const { notifyAiSource } = await import("./aiHelpers");

describe("notifyAiSource", () => {
  beforeEach(() => {
    toastFn.mockClear();
    toastFn.success.mockClear();
  });

  it("warns the user when the rule-based fallback produced the result", () => {
    notifyAiSource({ generatedBy: "RULE_BASED" }, "Done");
    expect(toastFn).toHaveBeenCalledOnce();
    expect(toastFn.success).not.toHaveBeenCalled();
  });

  it("shows a success toast for real AI results", () => {
    notifyAiSource({ generatedBy: "AI" }, "Done");
    expect(toastFn.success).toHaveBeenCalledWith("Done");
    expect(toastFn).not.toHaveBeenCalled();
  });
});
