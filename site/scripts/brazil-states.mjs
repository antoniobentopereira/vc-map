// One-off: fetch the IBGE Brazilian state outlines (TopoJSON, minimum quality) and the state names, and write
// src/data/brazil-states.json with each state's sigla and name. Run with `node scripts/brazil-states.mjs`.
import { writeFileSync } from "node:fs";

const MESH = "https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?formato=application/json&intrarregiao=UF&qualidade=minima";
const NAMES = "https://servicodados.ibge.gov.br/api/v1/localidades/estados";

const topology = await (await fetch(MESH)).json();
const states = new Map((await (await fetch(NAMES)).json()).map((s) => [String(s.id), { sigla: s.sigla, name: s.nome }]));
const object = topology.objects.BRUF;
for (const g of object.geometries) {
  const s = states.get(g.properties.codarea);
  if (!s) throw new Error(`unknown state code ${g.properties.codarea}`);
  g.properties = s;
}
topology.objects = { states: object };
writeFileSync(new URL("../src/data/brazil-states.json", import.meta.url), JSON.stringify(topology));
console.log(`wrote ${object.geometries.length} states`);
