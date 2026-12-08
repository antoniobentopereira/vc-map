// IBGE Brazilian state outlines (bundled, minimum quality; scripts/brazil-states.mjs fetched them): the lines drawn
// inside Brazil, each state's name, and the middle of its land, where its Cluster sits.
import { geoCentroid } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { Feature, Geometry } from "geojson";
import data from "../data/brazil-states.json";
import { largestPart } from "./countries";

type State = { sigla: string; name: string };
/** The bundled state outlines, each with its sigla and name. */
export const statesTopology = data as unknown as Topology<{ states: GeometryCollection<State> }>;

const states = new Map(
  (feature(statesTopology, statesTopology.objects.states).features as Feature<Geometry, State>[]).map((f) => [f.properties.sigla, f]),
);

/** A state's full name ("São Paulo" for SP); the sigla itself for one IBGE does not know. */
export const stateName = (sigla: string) => states.get(sigla)?.properties.name ?? sigla;

/** The middle of a state's largest landmass as [longitude, latitude]; undefined for an unknown sigla. */
export function stateMiddle(sigla: string): [number, number] | undefined {
  const f = states.get(sigla);
  return f && (geoCentroid(largestPart(f.geometry)) as [number, number]);
}
