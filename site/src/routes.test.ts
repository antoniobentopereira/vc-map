import { describe, expect, it } from "vitest";
import { hashOf, parseHash, type Known, type Route } from "./routes";
import { LENSES } from "./shell/shell-data";

const known: Known = {
  lenses: ["float", "sector"],
  views: ["investors"],
  companies: ["tempo", "credaluga"],
};
const float: Route = { kind: "lens", id: "float" };

describe("routes", () => {
  it.each<Route>([
    { kind: "lens", id: "float" },
    { kind: "lens", id: "sector" },
    { kind: "view", id: "investors" },
    { kind: "company", slug: "tempo" },
  ])("round trips %o", (route) => {
    expect(parseHash(hashOf(route), known)).toEqual(route);
  });

  it("writes Float as #/", () => {
    expect(hashOf(float)).toBe("#/");
  });

  it.each(["", "#", "#/", "#/float"])("reads %j as Float", (hash) => {
    expect(parseHash(hash, known)).toEqual(float);
  });

  it.each(["#/nope", "#/founding-year", "#/exit-wall", "#/company/ghost", "#/company/", "#/company/tempo/x", "#/sector/x", "garbage"])(
    "resolves unknown or unbuilt %j to Float",
    (hash) => {
      expect(parseHash(hash, known)).toEqual(float);
    },
  );

  it("ignores a trailing slash", () => {
    expect(parseHash("#/sector/", known)).toEqual({ kind: "lens", id: "sector" });
  });

  const built: Known = { ...known, lenses: LENSES.filter((l) => l.built).map((l) => l.id) };

  it.each(["float", "fund", "sector", "status", "founding-year", "place"])("resolves #/%s once its Lens is built", (id) => {
    expect(parseHash(`#/${id}`, built)).toEqual({ kind: "lens", id });
  });

  it("no longer knows #/country: the Lens is Place now", () => {
    expect(parseHash("#/country", built)).toEqual(float);
    expect(LENSES.map((l) => l.id)).not.toContain("country");
  });
});
