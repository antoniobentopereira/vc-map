// Hash addresses <-> app state. Unknown or unbuilt addresses resolve to Float; an unknown place to the Place world level.

export type Route =
  /** `place`: the Place Lens's drill level as slugs, [country] or [country, state or city]; absent at the world level. */
  | { kind: "lens"; id: string; place?: string[] }
  | { kind: "view"; id: string }
  | { kind: "company"; slug: string };

/** What exists right now: built Lens and View ids, company slugs, and the Place levels below the world ("brazil", "brazil/sp"). */
export type Known = { lenses: string[]; views: string[]; companies: string[]; places: string[] };

const FLOAT: Route = { kind: "lens", id: "float" };

export function hashOf(route: Route): string {
  if (route.kind === "company") return `#/company/${encodeURIComponent(route.slug)}`;
  if (route.kind === "lens" && route.id === "float") return "#/";
  if (route.kind === "lens" && route.place?.length) return `#/${route.id}/${route.place.map(encodeURIComponent).join("/")}`;
  return `#/${route.id}`;
}

export function parseHash(hash: string, known: Known): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decode);
  if (parts.length === 0) return FLOAT;
  if (parts.length === 1) {
    const [id] = parts;
    if (known.lenses.includes(id)) return { kind: "lens", id };
    if (known.views.includes(id)) return { kind: "view", id };
  }
  if (parts[0] === "place" && known.lenses.includes("place")) {
    const place = parts.slice(1);
    return place.length && known.places.includes(place.join("/")) ? { kind: "lens", id: "place", place } : { kind: "lens", id: "place" };
  }
  if (parts.length === 2 && parts[0] === "company" && known.companies.includes(parts[1])) {
    return { kind: "company", slug: parts[1] };
  }
  return FLOAT;
}

function decode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
