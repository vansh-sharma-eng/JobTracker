import { describe, it, expect } from "vitest";
import client, { buildBaseUrl, isTokenExpired } from "./client";

function makeJwt(expSeconds) {
  const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = btoa(JSON.stringify({ sub: "1", exp: expSeconds }));
  return `${header}.${payload}.sig`;
}

describe("api client", () => {
  it("uses a same-origin base URL by default so the deployed site never calls localhost", () => {
    expect(client.defaults.baseURL).toBe("/api/v1");
  });

  it("normalizes VITE_API_BASE_URL so it always ends with /api/v1", () => {
    expect(buildBaseUrl("")).toBe("/api/v1");
    expect(buildBaseUrl(undefined)).toBe("/api/v1");
    expect(buildBaseUrl("http://localhost:8080")).toBe("http://localhost:8080/api/v1");
    expect(buildBaseUrl("http://localhost:8080/")).toBe("http://localhost:8080/api/v1");
    expect(buildBaseUrl("https://api.example.com/api/v1")).toBe("https://api.example.com/api/v1");
    expect(buildBaseUrl("https://api.example.com/api/v1///")).toBe("https://api.example.com/api/v1");
  });

  it("detects expired JWT access tokens via exp claim", () => {
    const past = Math.floor(Date.now() / 1000) - 60;
    const future = Math.floor(Date.now() / 1000) + 600;
    expect(isTokenExpired(makeJwt(past))).toBe(true);
    expect(isTokenExpired(makeJwt(future))).toBe(false);
    expect(isTokenExpired("not-a-jwt")).toBe(false);
  });
});
