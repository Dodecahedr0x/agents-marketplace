import { describe, expect, it } from "vitest";
import { providerProfilePath } from "./profileRoutes";

describe("providerProfilePath", () => {
  it("builds a profile route for a provider pubkey", () => {
    expect(providerProfilePath("Provider111111111111111111111111111111111")).toBe(
      "/profile/Provider111111111111111111111111111111111",
    );
  });
});
