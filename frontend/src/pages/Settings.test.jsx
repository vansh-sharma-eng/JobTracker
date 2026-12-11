import React, { createElement } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Settings from "./Settings";

globalThis.React = React;

let mockUser = null;

vi.mock("react-router-dom", () => ({
  Link: ({ children, to }) => createElement("a", { href: to }, children),
  useNavigate: () => vi.fn(),
}));

vi.mock("../context/useAuth", () => ({
  useAuth: () => ({
    user: mockUser,
    updateUser: vi.fn(),
    logout: vi.fn(),
    clearLocalSession: vi.fn(),
  }),
}));

vi.mock("../components/Header", () => ({
  default: ({ title }) => createElement("header", null, title),
}));

vi.mock("../components/GoogleSignIn", () => ({
  default: ({ label }) => createElement("button", { type: "button" }, label),
}));

vi.mock("../api/users", () => ({
  changePassword: vi.fn(),
  setPassword: vi.fn(),
  deleteAccount: vi.fn(),
  deleteAvatar: vi.fn(),
  fetchAvatarBlob: vi.fn(),
  getProfile: vi.fn(() => Promise.resolve(mockUser)),
  updateProfileName: vi.fn(),
  uploadAvatar: vi.fn(),
}));

vi.mock("../api/jobs", () => ({
  exportJson: vi.fn(),
}));

describe("Settings password card", () => {
  beforeEach(() => {
    mockUser = null;
  });

  it("shows the Set a password card when user.hasPassword is false", () => {
    mockUser = {
      id: 1,
      name: "Google User",
      email: "google@example.com",
      hasPassword: false,
    };

    const html = renderToStaticMarkup(createElement(Settings));

    expect(html).toContain("Set a password");
    expect(html).toContain(
      "You signed up with Google. Set a password to also log in with your email."
    );
    expect(html).toContain("Verify with Google and save");
    expect(html).not.toContain("Current Password");
  });

  it("shows the Change Password card when user.hasPassword is true", () => {
    mockUser = {
      id: 2,
      name: "Email User",
      email: "email@example.com",
      hasPassword: true,
    };

    const html = renderToStaticMarkup(createElement(Settings));

    expect(html).toContain("Change Password");
    expect(html).toContain("Current Password");
    expect(html).not.toContain("Set a password");
    expect(html).not.toContain("Verify with Google and save");
  });
});
