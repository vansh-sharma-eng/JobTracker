import { describe, it, expect } from "vitest";
import { validatePassword } from "./passwordPolicy";

describe("validatePassword", () => {
  it("requires at least 10 characters", () => {
    expect(validatePassword("short1234")).toBe("Password must be at least 10 characters");
    expect(validatePassword("ValidPass10")).toBeNull();
  });

  it("rejects passwords equal to email or name", () => {
    expect(validatePassword("user@example.com", { email: "User@Example.com", name: "Alex" })).toBe(
      "Password must not be the same as your email"
    );
    expect(validatePassword("Alexander Smith", { email: "a@b.com", name: "alexander smith" })).toBe(
      "Password must not be the same as your name"
    );
  });
});
