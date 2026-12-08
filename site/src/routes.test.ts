import { describe, expect, it } from "vitest";
import { hashOf, parseHash, type Known, type Route } from "./routes";
import { LENSES } from "./shell/shell-data";

const known: Known = {
  lenses: ["float", "sector"],
  views: ["investors"],
  companies: ["tempo", "credaluga"],
  places: [],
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

  describe("Place levels", () => {
    const withPlace: Known = { ...built, places: ["brazil", "brazil/sp", "united-states", "united-states/new-york"] };
    const world: Route = { kind: "lens", id: "place" };

    it.each<Route>([
      { kind: "lens", id: "place", place: ["brazil"] },
      { kind: "lens", id: "place", place: ["brazil", "sp"] },
      { kind: "lens", id: "place", place: ["united-states", "new-york"] },
    ])("round trips %o", (route) => {
      expect(parseHash(hashOf(route), withPlace)).toEqual(route);
    });

    it("writes a level as its slugs under #/place", () => {
      expect(hashOf({ kind: "lens", id: "place", place: ["brazil", "sp"] })).toBe("#/place/brazil/sp");
      expect(hashOf(world)).toBe("#/place");
    });

    it.each(["#/place/atlantis", "#/place/brazil/xx", "#/place/sp", "#/place/brazil/sp/extra", "#/place/new-york"])(
      "resolves the unknown place %j to the world level",
      (hash) => {
        expect(parseHash(hash, withPlace)).toEqual(world);
      },
    );

    it("keeps #/place itself at the world level", () => {
      expect(parseHash("#/place", withPlace)).toEqual(world);
      expect(parseHash("#/place/", withPlace)).toEqual(world);
    });
  });
});
