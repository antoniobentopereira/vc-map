// The Place Lens's line map: the Natural Earth country outlines, drawn once in map units
// as thin brown hairlines with no fill. The engine's camera scales and moves the layer; the lines stay 1px wide.
import { Graphics } from "pixi.js";
import { geoPath } from "d3-geo";
import { mesh } from "topojson-client";
import { tokens } from "./config";
import { topology } from "./countries";
import { projection } from "./place";

export function drawWorld(): Graphics {
  const g = new Graphics();
  // Pixi's Graphics has the moveTo / lineTo / closePath / arc d3-geo draws with.
  geoPath(projection, g as unknown as CanvasRenderingContext2D)(mesh(topology, topology.objects.countries));
  return g.stroke({ width: 1, color: tokens.brown, alpha: 0.35, pixelLine: true });
}
