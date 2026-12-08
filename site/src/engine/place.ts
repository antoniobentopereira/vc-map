// The Place Lens: a line map with numbered Clusters. Positions start in map units (a fixed Natural Earth projection of
// the world) and the camera turns them into screen px: it frames a box of map units inside the free part of the viewport.
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { dot, PHONE_BREAKPOINT, physics } from "./config";
import { countryMiddle } from "./countries";
import { stateMiddle, stateName } from "./brazil";
import type { Decoration, LensCompany, LensLayout, Place, Point, Viewport } from "./lens";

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
/** Room kept clear below the top bar for the breadcrumb (World › Brazil › São Paulo), which the shell draws there below the world. */
export const CRUMB_BAND = 36;
/** The smallest box the camera frames, in map units (about 2.5 degrees), so a lone city is not blown up to fill the screen. */
const MIN_SPAN = 4;

/** A place name as an address part: "São Paulo" -> "sao-paulo". */
export const slugOf = (name: string) =>
  name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** What a company's place is grouped by below its country: its state in Brazil, its city elsewhere. */
function areaOf(p: Place): { slug: string; label: string } {
  return p.country === "Brazil" && p.state ? { slug: p.state.toLowerCase(), label: stateName(p.state) } : { slug: slugOf(p.city), label: p.city };
}

/**
 * Every level below the world that holds companies, as its address path ("brazil", "brazil/sp", "united-states/new-york")
 * and its name ("Brazil", "São Paulo", "New York").
 */
export function placeLevels(companies: LensCompany[]): Map<string, string> {
  const levels = new Map<string, string>();
  for (const { place } of companies) {
    if (!place) continue;
    const country = slugOf(place.country), area = areaOf(place);
    levels.set(country, place.country);
    levels.set(`${country}/${area.slug}`, area.label);
  }
  return levels;
}

/** The camera that fits `bounds` inside the viewport's free area, keeping `margin` px clear at every side (at most a quarter of it). */
export function frame(bounds: Bounds, viewport: Viewport, margin = 0): Camera {
  const { width, height, insets } = viewport;
  const freeW = width - insets.left - insets.right, freeH = height - insets.top - insets.bottom;
  margin = Math.min(margin, freeW / 4, freeH / 4);
  const W = Math.max(1, freeW - 2 * margin);
  const H = Math.max(1, freeH - 2 * margin);
  const k = Math.min(W / Math.max(1e-6, bounds.x1 - bounds.x0), H / Math.max(1e-6, bounds.y1 - bounds.y0));
  const cx = insets.left + margin + W / 2;
  const cy = insets.top + margin + H / 2;
  return { k, x: cx - ((bounds.x0 + bounds.x1) / 2) * k, y: cy - ((bounds.y0 + bounds.y1) / 2) * k };
}

/** Companies shown together at one point: a Cluster, or loose dots. Point in map units. */
type Group = { key: string; label: string; point: Point; ids: number[] };

/** The Place layout: every Lens layout field, plus the camera, the Clusters, the away dots and the state-lines switch, always set. */
export type PlaceLayout = LensLayout & { camera: Camera; clusters: Cluster[]; away: number[]; states: boolean };

/**
 * The Place Lens at a drill level: [] is the world, [country] a country, [country, state or city] the deepest level
 * (address slugs; an unknown level gives the world).
 * - The world groups companies by country, a country by Brazilian state (Brazil) or by city (elsewhere): one Cluster
 *   per group of 3 or more, Logo dots for the rest.
 * - The deepest level shows every company's Logo dot, scattered around its city's point without overlapping.
 * - Companies outside the level are "away": they go with their own place under the new camera, and the engine hides them.
 * - Companies with no place sit in an "HQ unknown" tray in the bottom-left corner at every level.
 * The camera frames every group's point and every company in the level.
 */
export function layoutPlace(companies: LensCompany[], viewport: Viewport, drill: string[] = []): PlaceLayout {
  const radius = viewport.width < PHONE_BREAKPOINT ? dot.radiusPhone : dot.radiusDesktop;
  const cell = radius + physics.collidePad;
  const levels = placeLevels(companies);
  const path = drill.length && levels.has(drill.join("/")) ? drill : [];
  const depth = path.length;
  // Below the world the breadcrumb sits under the top bar; keep clear of it.
  if (depth) viewport = { ...viewport, insets: { ...viewport.insets, top: viewport.insets.top + CRUMB_BAND } };
  const brazil = depth > 0 && levels.get(path[0]) === "Brazil";
  const inLevel = (p: Place) => (depth < 1 || slugOf(p.country) === path[0]) && (depth < 2 || areaOf(p).slug === path[1]);
  const at = (i: number) => project(companies[i].place!.lon, companies[i].place!.lat);

  // Group the level's companies: by country, then by state or city, then by city.
  const groups = new Map<string, Group>();
  companies.forEach((c, i) => {
    if (!c.place || !inLevel(c.place)) return;
    const area = areaOf(c.place);
    const [key, label] =
      depth === 0 ? [slugOf(c.place.country), c.place.country] : depth === 1 ? [`${path[0]}/${area.slug}`, area.label] : [slugOf(c.place.city), c.place.city];
    const g = groups.get(key) ?? { key, label, point: { x: 0, y: 0 }, ids: [] };
    g.ids.push(i);
    groups.set(key, g);
  });
  // A country's or a Brazilian state's point is the middle of its land (the mean of its companies' cities if the map
  // does not know it); a city's is the city.
  for (const g of groups.values()) {
    const c = companies[g.ids[0]].place!;
    const middle = depth === 0 ? countryMiddle(c.country) : depth === 1 && brazil && c.state ? stateMiddle(c.state) : undefined;
    g.point = middle ? project(...middle) : centroid(g.ids.map(at));
  }
  const list = [...groups.values()];
  const points = [...list.flatMap((g) => g.ids.map(at)), ...list.map((g) => g.point)];
  // Keep the biggest body clear at every side, so a Cluster (or a city's dots) at the edge of the frame is whole.
  const folds = (g: Group) => depth < 2 && g.ids.length >= CLUSTER_MIN;
  const bodyRadius = (g: Group) => (folds(g) ? clusterRadius(g.ids.length, radius) : spiralRadius(g.ids.length, cell, radius));
  const biggest = Math.max(0, ...list.filter((g) => depth === 2 || folds(g)).map(bodyRadius));
  const camera = frame(atLeast(boundsOf(points), depth ? MIN_SPAN : 0), viewport, Math.max(2 * radius, biggest + radius / 2));
  const toScreen = (p: Point): Point => ({ x: p.x * camera.k + camera.x, y: p.y * camera.k + camera.y });

  const targets: (Point | null)[] = Array(companies.length).fill(null);
  const clusters: Cluster[] = [];
  const decorations: Decoration[] = [];
  // The tray sits in its corner and does not move; the level's bodies give way to it.
  const unplaced = companies.flatMap((c, i) => (c.place ? [] : [i]));
  const tray = unplaced.length ? trayOf(unplaced.length, viewport, cell, radius) : undefined;
  if (tray) {
    spiral(unplaced, tray, cell, targets);
    decorations.push({ text: `HQ unknown · ${unplaced.length}`, x: tray.x, y: tray.y - tray.radius - 8 });
  }
  const taken: Bounds[] = decorations.map(nameBox);
  let stageHeight = viewport.height;

  if (depth < 2) {
    // Each group is a body: a Cluster, or its loose dots packed around its point. Bodies start at their group's point
    // and are then pushed apart until none overlaps another (smaller ones give way more).
    const bodies = list.map((g) => ({ ...g, folded: folds(g), ...toScreen(g.point), radius: bodyRadius(g) }));
    separate(bodies, tray ? [tray] : [], viewport, physics.collidePad);
    for (const b of bodies) {
      if (b.folded) {
        clusters.push({ key: b.key, label: b.label, count: b.ids.length, x: b.x, y: b.y, radius: b.radius, ids: b.ids });
        for (const id of b.ids) targets[id] = { x: b.x, y: b.y };
      } else spiral(b.ids, b, cell, targets);
    }
    // Names go on after every body has its place, biggest first, each clear of the bodies, the tray and the names before it.
    const obstacles = tray ? [...bodies, tray] : bodies;
    for (const b of [...bodies].sort((p, q) => q.ids.length - p.ids.length)) {
      const name = nameBeside(b.label, b, obstacles, taken, viewport) ?? nameAt(b.label, b);
      decorations.push(name);
      taken.push(nameBox(name));
    }
  } else {
    // The deepest level: every dot gets its own spot, as near its city's point as the dots already placed allow,
    // biggest city first. If the free area is too small for them all, the stage grows taller and scrolls.
    const pitch = 2 * cell;
    const cities = [...list].sort((p, q) => q.ids.length - p.ids.length);
    const fixed = tray ? [tray] : [];
    const starts = cities.map((g) => ({ ...toScreen(g.point), ids: g.ids }));
    let bottom = viewport.height - viewport.insets.bottom;
    let spots: Map<number, Point> | null;
    while (!(spots = scatter(starts, { ...viewport, bottom }, radius, pitch, fixed, taken))) bottom += viewport.height / 4;
    for (const [id, p] of spots) targets[id] = p;
    stageHeight = Math.max(viewport.height, bottom + viewport.insets.bottom);
    // Each city is named beside its dots where that is clear of every dot, the tray and the names before it.
    const dots: Circle[] = [...spots.values()].map((p) => ({ ...p, radius }));
    const obstacles = tray ? [...dots, tray] : dots;
    for (const g of cities) {
      const own = g.ids.map((id) => spots.get(id)!);
      const center = centroid(own);
      const body = { ...center, radius: Math.max(...own.map((p) => dist(p, center))) + radius };
      const name = nameBeside(g.label, body, obstacles, taken, { ...viewport, height: stageHeight });
      if (!name) continue;
      decorations.push(name);
      taken.push(nameBox(name));
    }
  }

  // Companies outside the level go with their own place under the new camera (mostly off the frame); the engine fades them out.
  const away = companies.flatMap((c, i) => (c.place && !inLevel(c.place) ? [i] : []));
  for (const i of away) targets[i] = toScreen(at(i));
  return {
    targets, stageWidth: viewport.width, stageHeight, scrollLeft: 0, decorations, balls: [], camera, clusters, away, states: brazil,
    tray: tray && { x: tray.x, y: tray.y },
  };
}

/**
 * Place dots one by one, each at the first free spot along a golden-angle spiral out from its city's point: inside the
 * free area (down to `area.bottom`), `pitch` from every dot before it and clear of the fixed circles and boxes (the tray and
 * its title). Null when one finds no room.
 */
function scatter(
  cities: (Point & { ids: number[] })[],
  area: Viewport & { bottom: number },
  radius: number,
  pitch: number,
  fixed: Circle[],
  boxes: Bounds[],
): Map<number, Point> | null {
  const { width, insets, bottom } = area;
  const x0 = insets.left + radius, x1 = width - insets.right - radius, y0 = insets.top + radius, y1 = bottom - radius;
  const reach = 2 * Math.hypot(width, bottom);
  const step = pitch * 0.3;
  const spots = new Map<number, Point>();
  // Placed dots by grid cell, one pitch wide, so a candidate checks only the dots in the cells around it.
  const grid = new Map<string, Point[]>();
  const cellOf = (p: Point) => [Math.floor(p.x / pitch), Math.floor(p.y / pitch)];
  const crowded = (p: Point) => {
    const [cx, cy] = cellOf(p);
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) if (grid.get(`${i},${j}`)?.some((q) => dist(p, q) < pitch)) return true;
    return false;
  };
  for (const city of cities)
    for (const id of city.ids) {
      let spot: Point | undefined;
      for (let k = 0; !spot; k++) {
        const d = step * Math.sqrt(k);
        if (d > reach) return null;
        const p = { x: city.x + Math.cos(k * GOLDEN_ANGLE) * d, y: city.y + Math.sin(k * GOLDEN_ANGLE) * d };
        if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
        if (crowded(p) || fixed.some((f) => dist(p, f) < f.radius + radius + physics.collidePad)) continue;
        if (boxes.some((b) => Math.hypot(clamp(p.x, b.x0, b.x1) - p.x, clamp(p.y, b.y0, b.y1) - p.y) < radius + physics.collidePad)) continue;
        spot = p;
      }
      spots.set(id, spot);
      const key = cellOf(spot).join(",");
      grid.set(key, [...(grid.get(key) ?? []), spot]);
    }
  return spots;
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

/** A name right below a body. */
const nameAt = (text: string, body: Circle): Decoration => ({ text, x: body.x, y: body.y + body.radius + 4 + NAME_HEIGHT });

/**
 * A place's name beside its body: below it, else above, right or left, whichever first stays inside the free area,
 * off every body and off every name already placed; undefined when none does.
 */
function nameBeside(text: string, body: Circle, bodies: Circle[], taken: Bounds[], viewport: Viewport): Decoration | undefined {
  const { width, height, insets } = viewport;
  const w = nameWidth(text), gap = 4;
  const spots: Decoration[] = [
    nameAt(text, body),
    { text, x: body.x, y: body.y - body.radius - gap },
    { text, x: body.x + body.radius + gap + w / 2, y: body.y + NAME_HEIGHT / 2 },
    { text, x: body.x - body.radius - gap - w / 2, y: body.y + NAME_HEIGHT / 2 },
  ];
  const clear = (d: Decoration) => {
    const box = nameBox(d);
    return (
      box.x0 >= insets.left && box.x1 <= width - insets.right && box.y0 >= insets.top && box.y1 <= height - insets.bottom &&
      bodies.every((c) => Math.hypot(clamp(c.x, box.x0, box.x1) - c.x, clamp(c.y, box.y0, box.y1) - c.y) >= c.radius) &&
      taken.every((t) => box.x1 <= t.x0 || t.x1 <= box.x0 || box.y1 <= t.y0 || t.y1 <= box.y0)
    );
  };
  return spots.find(clear);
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

/** A box grown about its middle to at least `span` map units each way. */
function atLeast(b: Bounds, span: number): Bounds {
  const w = Math.max(0, span - (b.x1 - b.x0)) / 2, h = Math.max(0, span - (b.y1 - b.y0)) / 2;
  return { x0: b.x0 - w, x1: b.x1 + w, y0: b.y0 - h, y1: b.y1 + h };
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function boundsOf(points: Point[]): Bounds {
  if (!points.length) return WORLD;
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const centroid = (ps: Point[]): Point => ({ x: mean(ps.map((p) => p.x)), y: mean(ps.map((p) => p.y)) });
