import { describe, it, expect } from "vitest";

describe("api client", () => {
  it("uses a same-origin base URL by default so the deployed site never calls localhost", async () => {
    const { default: client } = await import("./client");
    expect(client.defaults.baseURL).toBe("/api/v1");
  });
});
