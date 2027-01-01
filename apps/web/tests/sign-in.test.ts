import { describe, expect, it } from "vitest";
import { returnPath, signInErrorPath, signInTargets } from "../lib/sign-in";

describe("returnPath", () => {
  it("keeps a page on the site", () => {
    expect(returnPath("/following?tab=teams")).toBe("/following?tab=teams");
  });

  it("goes home rather than back to the sign-in page", () => {
    for (const next of ["/sign-in", "/sign-in/", "/sign-in?error=state_mismatch", "/./sign-in"]) {
      expect(returnPath(next)).toBe("/");
    }
  });

  it("goes home when there is no usable page", () => {
    expect(returnPath(undefined)).toBe("/");
    expect(returnPath("//evil.example")).toBe("/");
  });
});

describe("signInTargets", () => {
  it("comes back to the page it started on, and remembers it if sign-in fails", () => {
    expect(signInTargets("/following", "?tab=teams")).toEqual({
      callbackURL: "/following?tab=teams",
      errorCallbackURL: "/sign-in?next=%2Ffollowing%3Ftab%3Dteams",
    });
  });

  it("never comes back to an error on the sign-in page", () => {
    expect(signInTargets("/sign-in", "?error=state_mismatch")).toEqual({
      callbackURL: "/",
      errorCallbackURL: "/sign-in",
    });
  });

  it("carries the first page through a retry", () => {
    expect(signInTargets("/sign-in", "?next=%2Fidols&error=state_mismatch")).toEqual({
      callbackURL: "/idols",
      errorCallbackURL: "/sign-in?next=%2Fidols",
    });
  });
});

describe("signInErrorPath", () => {
  it("adds the reason, with or without a page to go back to", () => {
    expect(signInErrorPath("/sign-in", "unknown")).toBe("/sign-in?error=unknown");
    expect(signInErrorPath("/sign-in?next=%2Fidols", "too_many_requests")).toBe(
      "/sign-in?next=%2Fidols&error=too_many_requests",
    );
  });
});
