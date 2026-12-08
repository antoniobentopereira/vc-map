// The Place Lens: a line map with numbered Clusters. Positions start in map units (a fixed Natural Earth projection of
// the world) and the camera turns them into screen px: it frames a box of map units inside the free part of the viewport.
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { dot, PHONE_BREAKPOINT, physics } from "./config";
import { countryMiddle } from "./countries";
import type { Decoration, LensCompany, LensLayout, Point, Viewport } from "./lens";

/** A box in map units. */
export type Bounds = { x0: number; y0: number; x1: number; y1: number };
/** Map units to screen px: screen = map * k + (x, y). */
export type Camera = { k: number; x: number; y: number };
/** 3 or more Logo dots gathered at one place, folded behind a numbered circle. Center in screen px. */
export type Cluster = { key: string; label: string; count: number; x: number; y: number; radius: number; ids: number[] };

/** The projection every map shape and place goes through; the camera does the rest. */
export const projection = geoNaturalEarth1().scale(100).translate([0, 0]);
const [[wx0, wy0], [wx1, wy1]] = geoPath(projection).bounds({ type: "Sphere" });
/** The whole world, where the camera starts. */
export const WORLD: Bounds = { x0: wx0, y0: wy0, x1: wx1, y1: wy1 };

/** A longitude and latitude in map units. */
export const project = (lon: number, lat: number): Point => {
  const [x, y] = projection([lon, lat])!;
  return { x, y };
};

/** A place with fewer companies than this shows its Logo dots, never a Cluster. */
export const CLUSTER_MIN = 3;
const GOLDEN_ANGLE = 2.39996;
/** Rough width of the tray's 15px semibold title. */
const TRAY_TITLE_WIDTH = 120;
/** Height of a 15px title line. */
const NAME_HEIGHT = 18;

/** The camera that fits `bounds` inside the viewport's free area, keeping `margin` px clear at every side. */
export function frame(bounds: Bounds, viewport: Viewport, margin = 0): Camera {
  const { width, height, insets } = viewport;
  const W = Math.max(1, width - insets.left - insets.right - 2 * margin);
  const H = Math.max(1, height - insets.top - insets.bottom - 2 * margin);
  const k = Math.min(W / Math.max(1e-6, bounds.x1 - bounds.x0), H / Math.max(1e-6, bounds.y1 - bounds.y0));
  const cx = insets.left + margin + W / 2;
  const cy = insets.top + margin + H / 2;
  return { k, x: cx - ((bounds.x0 + bounds.x1) / 2) * k, y: cy - ((bounds.y0 + bounds.y1) / 2) * k };
}

/**
 * The world level: one Cluster per country with 3 or more companies, Logo dots for the rest, and an "HQ unknown" tray
 * in the bottom-left corner for companies with no place. The camera frames every placed company and every country's point.
 */
export function layoutPlace(companies: LensCompany[], viewport: Viewport): LensLayout & { camera: Camera; clusters: Cluster[] } {
  const radius = viewport.width < PHONE_BREAKPOINT ? dot.radiusPhone : dot.radiusDesktop;
  const cell = radius + physics.collidePad;
  const groups = new Map<string, number[]>();
  companies.forEach((c, i) => {
    if (c.place) groups.set(c.place.country, [...(groups.get(c.place.country) ?? []), i]);
  });
  const at = (i: number) => project(companies[i].place!.lon, companies[i].place!.lat);
  // A country's point is the middle of its land (the mean of its companies' cities if the map does not know it).
  const middles = new Map(
    [...groups].map(([country, ids]) => {
      const m = countryMiddle(country);
      const ps = ids.map(at);
      return [country, m ? project(...m) : { x: mean(ps.map((p) => p.x)), y: mean(ps.map((p) => p.y)) }];
    }),
  );
  const points = [...[...groups.values()].flat().map(at), ...middles.values()];
  // Keep the biggest Cluster's radius clear at every side, so a Cluster at the edge of the frame is whole.
  const biggest = Math.max(0, ...[...groups.values()].filter((ids) => ids.length >= CLUSTER_MIN).map((ids) => clusterRadius(ids.length, radius)));
  const camera = frame(boundsOf(points), viewport, Math.max(2 * radius, biggest + radius / 2));
  const toScreen = (p: Point): Point => ({ x: p.x * camera.k + camera.x, y: p.y * camera.k + camera.y });

  // Each country is a body: a Cluster, or its loose dots packed around its point. Bodies start at their country's
  // point and are then pushed apart until none overlaps another (smaller ones give way more).
  const bodies = [...groups].map(([country, ids]) => {
    const center = toScreen(middles.get(country)!);
    const folded = ids.length >= CLUSTER_MIN;
    return { country, ids, folded, ...center, radius: folded ? clusterRadius(ids.length, radius) : spiralRadius(ids.length, cell, radius) };
  });
  // The tray sits in its corner and does not move; the countries give way to it.
  const unplaced = companies.flatMap((c, i) => (c.place ? [] : [i]));
  const tray = unplaced.length ? trayOf(unplaced.length, viewport, cell, radius) : undefined;
  separate(bodies, tray ? [tray] : [], viewport, physics.collidePad);

  const targets: (Point | null)[] = Array(companies.length).fill(null);
  const clusters: Cluster[] = [];
  for (const b of bodies) {
    if (b.folded) {
      clusters.push({ key: b.country, label: b.country, count: b.ids.length, x: b.x, y: b.y, radius: b.radius, ids: b.ids });
      for (const id of b.ids) targets[id] = { x: b.x, y: b.y };
    } else spiral(b.ids, b, cell, targets);
  }
  const decorations: Decoration[] = [];
  if (tray) {
    spiral(unplaced, tray, cell, targets);
    decorations.push({ text: `HQ unknown · ${unplaced.length}`, x: tray.x, y: tray.y - tray.radius - 8 });
  }
  // Names go on after every body has its place, biggest first, each clear of the bodies, the tray and the names before it.
  const taken: Bounds[] = decorations.map(nameBox);
  const obstacles = tray ? [...bodies, tray] : bodies;
  for (const b of [...bodies].sort((p, q) => q.ids.length - p.ids.length)) {
    const name = nameBeside(b.country, b, obstacles, taken);
    decorations.push(name);
    taken.push(nameBox(name));
  }
  return { targets, stageWidth: viewport.width, stageHeight: viewport.height, scrollLeft: 0, decorations, balls: [], camera, clusters, tray: tray && { x: tray.x, y: tray.y } };
}

type Circle = Point & { radius: number };

/** The "HQ unknown" tray: a small ball of dots in the bottom-left corner of the free area. */
function trayOf(count: number, viewport: Viewport, cell: number, dotRadius: number): Circle {
  const { height, insets } = viewport;
  const radius = spiralRadius(count, cell, dotRadius);
  const margin = dotRadius / 2;
  return { x: insets.left + margin + Math.max(radius, TRAY_TITLE_WIDTH / 2), y: height - insets.bottom - margin - radius, radius };
}

/**
 * Push overlapping circles apart, the smaller one moving more, keeping each inside the viewport's free area.
 * `fixed` circles never move; the others move fully out of their way.
 */
function separate(circles: Circle[], fixed: Circle[], viewport: Viewport, gap: number) {
  const { width, height, insets } = viewport;
  for (let pass = 0; pass < 200; pass++) {
    let moved = false;
    for (const f of fixed)
      for (const c of circles) {
        const dx = c.x - f.x, dy = c.y - f.y;
        const d = Math.hypot(dx, dy);
        const overlap = f.radius + c.radius + gap - d;
        if (overlap <= 0) continue;
        moved = true;
        const [ux, uy] = d > 0 ? [dx / d, dy / d] : [1, 0];
        c.x += ux * overlap; c.y += uy * overlap;
      }
    circles.forEach((a, i) =>
      circles.slice(i + 1).forEach((b) => {
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const overlap = a.radius + b.radius + gap - d;
        if (overlap <= 0) return;
        moved = true;
        const [ux, uy] = d > 0 ? [dx / d, dy / d] : [0, 1];
        const share = b.radius / (a.radius + b.radius); // how much of the push the first circle takes
        a.x -= ux * overlap * share; a.y -= uy * overlap * share;
        b.x += ux * overlap * (1 - share); b.y += uy * overlap * (1 - share);
      }),
    );
    for (const c of circles) {
      c.x = clamp(c.x, insets.left + c.radius, width - insets.right - c.radius);
      c.y = clamp(c.y, insets.top + c.radius, height - insets.bottom - c.radius);
    }
    if (!moved) return;
  }
}

/** A name's box: titles are anchored at the middle of their baseline. */
/** Rough width of a 15px semibold name, a little generous. */
const nameWidth = (text: string) => text.length * 8 + 6;

const nameBox = (d: Decoration): Bounds => {
  const w = nameWidth(d.text);
  return { x0: d.x - w / 2, x1: d.x + w / 2, y0: d.y - NAME_HEIGHT, y1: d.y };
};

/**
 * A country's name beside its body: below it, else above, right or left, whichever first stays off every body and
 * every name already placed (below when none does).
 */
function nameBeside(text: string, body: Circle, bodies: Circle[], taken: Bounds[]): Decoration {
  const w = nameWidth(text), gap = 4;
  const spots: Decoration[] = [
    { text, x: body.x, y: body.y + body.radius + gap + NAME_HEIGHT },
    { text, x: body.x, y: body.y - body.radius - gap },
    { text, x: body.x + body.radius + gap + w / 2, y: body.y + NAME_HEIGHT / 2 },
    { text, x: body.x - body.radius - gap - w / 2, y: body.y + NAME_HEIGHT / 2 },
  ];
  const clear = (d: Decoration) => {
    const box = nameBox(d);
    return (
      bodies.every((c) => Math.hypot(clamp(c.x, box.x0, box.x1) - c.x, clamp(c.y, box.y0, box.y1) - c.y) >= c.radius) &&
      taken.every((t) => box.x1 <= t.x0 || t.x1 <= box.x0 || box.y1 <= t.y0 || t.y1 <= box.y0)
    );
  };
  return spots.find(clear) ?? spots[0];
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A Cluster's radius grows with the square root of its count, starting a little bigger than a Logo dot. */
const clusterRadius = (count: number, dotRadius: number) => dotRadius * (0.6 + 0.25 * Math.sqrt(count));

/** How far a spiral of n dots reaches from its center, dot edges included. */
const spiralRadius = (n: number, cell: number, dotRadius: number) => (n === 1 ? dotRadius : cell * 1.05 * Math.sqrt(n - 0.5) + dotRadius);

/** Dots packed in a golden-angle spiral around a point (a lone dot sits on it). */
function spiral(ids: number[], center: Point, cell: number, targets: (Point | null)[]) {
  ids.forEach((id, k) => {
    const d = ids.length === 1 ? 0 : cell * 1.05 * Math.sqrt(k + 0.5);
    targets[id] = { x: center.x + Math.cos(k * GOLDEN_ANGLE) * d, y: center.y + Math.sin(k * GOLDEN_ANGLE) * d };
  });
}

function boundsOf(points: Point[]): Bounds {
  if (!points.length) return WORLD;
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
