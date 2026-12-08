// Natural Earth 1:110m countries (world-atlas, bundled): the outlines the map draws, and the middle of each country's
// land, where its Cluster sits.
import { geoArea, geoCentroid } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { Feature, Geometry, Polygon } from "geojson";
import world from "world-atlas/countries-110m.json";

export const topology = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;

/** Our country names that Natural Earth spells differently. */
const NATURAL_EARTH_NAMES: Record<string, string> = { "United States": "United States of America" };

const features = feature(topology, topology.objects.countries).features as Feature<Geometry, { name: string }>[];
const middles = new Map<string, [number, number]>();

/**
 * The middle of a country's largest landmass as [longitude, latitude], so overseas parts (Alaska, French Guiana)
 * do not pull it away from the mainland; undefined for a country the map does not know.
 */
export function countryMiddle(country: string): [number, number] | undefined {
  if (!middles.has(country)) {
    const name = NATURAL_EARTH_NAMES[country] ?? country;
    const f = features.find((x) => x.properties.name === name);
    if (!f) return undefined;
    middles.set(country, geoCentroid(largestPart(f.geometry)) as [number, number]);
  }
  return middles.get(country);
}

/** The largest polygon of a shape, so overseas parts and islands are left out of its middle and its frame. */
export function largestPart(g: Geometry): Polygon {
  const parts: Polygon[] = g.type === "MultiPolygon" ? g.coordinates.map((coordinates) => ({ type: "Polygon", coordinates })) : [g as Polygon];
  return parts.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a));
}
