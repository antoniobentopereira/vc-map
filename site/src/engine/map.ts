// The Place Lens's line map: Natural Earth 1:110m country outlines (world-atlas, bundled), drawn once in map units
// as thin brown hairlines with no fill. The engine's camera scales and moves the layer; the lines stay 1px wide.
import { Graphics } from "pixi.js";
import { geoPath } from "d3-geo";
import { mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import world from "world-atlas/countries-110m.json";
import { tokens } from "./config";
import { projection } from "./place";

export function drawWorld(): Graphics {
  const topology = world as unknown as Topology<{ countries: GeometryCollection }>;
  const g = new Graphics();
  // Pixi's Graphics has the moveTo / lineTo / closePath / arc d3-geo draws with.
  geoPath(projection, g as unknown as CanvasRenderingContext2D)(mesh(topology, topology.objects.countries));
  return g.stroke({ width: 1, color: tokens.brown, alpha: 0.35, pixelLine: true });
}
