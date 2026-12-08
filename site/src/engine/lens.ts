import { dot, PHONE_BREAKPOINT, physics } from "./config";
import { SECTORS } from "../sectors";
import { layoutPlace, type Camera, type Cluster } from "./place";

export type LensId = "float" | "fund" | "sector" | "status" | "founding-year" | "place";
export type Point = { x: number; y: number };
export type Insets = { top: number; right: number; bottom: number; left: number };
export type Viewport = { width: number; height: number; insets: Insets };
export type Device = "desktop" | "phone";
/** A title drawn above a ball of dots. */
export type Decoration = { text: string; x: number; y: number; /** Name of a line icon drawn above the title. */ icon?: string };
/** A ball of dots: its center and radius, for the engine's benefit and for tests. */
export type Ball = { key: string; x: number; y: number; radius: number };
/** A company's operating Status, as stored in the Dataset. */
export type Status = "stealth" | "active" | "inactive" | "closed";
export const STATUSES: readonly Status[] = ["stealth", "active", "inactive", "closed"];
/** Where the map puts a company (resolved by the site data builder), with a Brazilian state for Brazil. */
export type Place = { country: string; state?: string; city: string; lat: number; lon: number };
/** What a Lens needs to know about a company: its Status and its acquirer, founding year and place, if known. */
export type LensCompany = { fund: string; sector: string; status: Status; acquirer?: string; yearFounded?: number; place?: Place };
/** A group a Lens may show as a ball, with the line icon drawn above its title, if any. */
type Group = { name: string; icon?: string };

export type LensLayout = {
  /** One target per Logo dot, in company order; null means the dot is left to drift (Float). */
  targets: (Point | null)[];
  /** Height of the stage in px. Float never scrolls, so it equals the viewport. */
  stageHeight: number;
  /** Width of the stage in px: the viewport, except a wide Lens may extend past the right edge (the view then pans). */
  stageWidth: number;
  /** Where the view opens horizontally on a stage wider than the screen, in px from the left. */
  scrollLeft: number;
  decorations: Decoration[];
  balls: Ball[];
  /** Place only: the camera framing the map (map units to screen px); the engine eases to it. */
  camera?: Camera;
  /** Place only: the Clusters. A dot whose index a Cluster holds is folded into it and targets its center. */
  clusters?: Cluster[];
  /** Place only: the center of the "HQ unknown" tray, when a company has no place. */
  tray?: Point;
  /** Place only: the dots of companies outside the drill level; the engine hides them as they leave the frame. */
  away?: number[];
  /** Place only: whether the Brazilian state outlines are drawn (inside Brazil). */
  states?: boolean;
};

export const deviceOf = (viewport: Viewport): Device => (viewport.width < PHONE_BREAKPOINT ? "phone" : "desktop");

/**
 * A Lens is a pure layout: companies, Lens and viewport in; one target per dot and a stage height out. Place also takes
 * its drill level: [] for the world, [country] or [country, state or city] as address slugs.
 */
export function layoutLens(lens: LensId, companies: LensCompany[], viewport: Viewport, drill: string[] = []): LensLayout {
  switch (lens) {
    case "float":
      return { targets: Array<null>(companies.length).fill(null), stageHeight: viewport.height, stageWidth: viewport.width, scrollLeft: 0, decorations: [], balls: [] };
    case "fund":
      return layoutGroups(companies.map((c) => `Fund ${c.fund}`), FUNDS, viewport);
    case "sector":
      return layoutGroups(companies.map((c) => c.sector), SECTORS, viewport);
    case "status":
      return layoutGroups(companies.map(statusGroupOf), STATUS_GROUPS, viewport);
    case "founding-year":
      return layoutYears(companies.map((c) => c.yearFounded), viewport);
    case "place":
      return layoutPlace(companies, viewport, drill);
  }
}

/** The Funds, in the order ties keep. */
const FUNDS: Group[] = [{ name: "Fund I" }, { name: "Fund II" }];
/** The Status Lens groups, in the order ties keep. They have no icons. */
const STATUS_GROUPS: Group[] = ["Stealth", "Active", "Acquired", "Inactive", "Closed"].map((name) => ({ name }));
const STATUS_LABELS: Record<Status, string> = { stealth: "Stealth", active: "Active", inactive: "Inactive", closed: "Closed" };

/** Acquisition wins over Status: a company with a recorded acquirer is Acquired, even if its brand later closed
 *  (Hyperplane), because being bought is an outcome, not a failure. Exit plays no part. */
function statusGroupOf(c: LensCompany): string {
  return c.acquirer ? "Acquired" : STATUS_LABELS[c.status];
}

/** Rough width of a 15px semibold title. */
const labelWidth = (text: string) => text.length * 7.8 + 6;
/** Space a ball's icon and title take above it. */
const TITLE_BLOCK = 54;
/** Empty space kept at each side of a packed stage. */
const SIDE_MARGIN: Record<Device, number> = { desktop: 24, phone: 8 };
const GOLDEN_ANGLE = 2.39996;

/**
 * One ball per group (a Fund, a Sector, a Status group), sized by its company count; empty groups are left out. A wide viewport lines the balls up in one row (the stage
 * extends right and pans when the row is wider than the screen); a phone stacks them in one column on a taller stage (and a wider one when a ball is wider than the screen).
 */
function layoutGroups(keys: string[], known: readonly Group[], viewport: Viewport): LensLayout {
  const { width, height, insets } = viewport;
  const W = width - insets.left - insets.right;
  const H = height - insets.top - insets.bottom;
  const phone = deviceOf(viewport) === "phone";
  const radius = phone ? dot.radiusPhone : dot.radiusDesktop;
  const cell = radius + physics.collidePad;
  const gap = phone ? cell : cell * 1.4;
  const names = known.map((k) => k.name);
  const groups = [...names.filter((n) => keys.includes(n)), ...new Set(keys.filter((k) => !names.includes(k)))];
  const members = new Map(groups.map((g) => [g, keys.flatMap((k, i) => (k === g ? [i] : []))]));
  groups.sort((a, b) => members.get(b)!.length - members.get(a)!.length); // biggest first (stable, so ties keep the known order)
  /** Width a ball and its title need side by side (the 15px semibold title is often wider than the ball). */
  const blockWidth = (g: string, scale: number) =>
    Math.max(2 * ballRadius(members.get(g)!.length, scale), labelWidth(`${g} · ${members.get(g)!.length}`));
  const ballRadius = (n: number, scale: number) => (cell * 1.05 * Math.sqrt(n - 0.5) + radius) * scale;

  // Ball centers per group, as offsets from the stage's top-left corner (inside the insets).
  let centers = new Map<string, Point>();
  const scale = 1;
  let contentHeight: number;
  let stageW = W;
  if (phone) {
    // One column. A ball wider than the screen widens the stage, and the view pans sideways.
    const widest = Math.max(...groups.map((g) => ballRadius(members.get(g)!.length, 1)));
    stageW = Math.max(W, 2 * widest + 2 * SIDE_MARGIN.phone);
    let y = 0;
    for (const g of groups) {
      const r = ballRadius(members.get(g)!.length, 1);
      centers.set(g, { x: stageW / 2, y: y + TITLE_BLOCK + r });
      y += TITLE_BLOCK + 2 * r + gap;
    }
    contentHeight = y - gap;
  } else {
    // One row, biggest group on the left. If that is wider than the screen the stage extends to
    // the right and the view pans. The balls share one center line, the tallest one with its title centered vertically.
    const row = groups;
    const widths = row.map((g) => blockWidth(g, 1));
    const rowWidth = widths.reduce((sum, w) => sum + w, 0) + gap * (groups.length - 1) + SIDE_MARGIN.desktop * 2;
    stageW = Math.max(W, rowWidth);
    const tallest = Math.max(...groups.map((g) => ballRadius(members.get(g)!.length, 1)));
    const axis = H / 2 + TITLE_BLOCK / 2;
    let x = (stageW - (rowWidth - SIDE_MARGIN.desktop * 2)) / 2;
    row.forEach((g, i) => {
      centers.set(g, { x: x + widths[i] / 2, y: axis });
      x += widths[i] + gap;
    });
    contentHeight = 2 * tallest + TITLE_BLOCK;
  }

  const targets: (Point | null)[] = Array(keys.length).fill(null);
  const decorations: Decoration[] = [];
  const balls: Ball[] = [];
  for (const g of groups) {
    const ids = members.get(g)!;
    const c = centers.get(g)!;
    const cx = insets.left + c.x;
    const cy = insets.top + c.y;
    ids.forEach((id, k) => {
      const r = cell * 1.05 * Math.sqrt(k + 0.5) * scale;
      targets[id] = { x: cx + Math.cos(k * GOLDEN_ANGLE) * r, y: cy + Math.sin(k * GOLDEN_ANGLE) * r };
    });
    const r = ballRadius(ids.length, scale);
    balls.push({ key: g, x: cx, y: cy, radius: r });
    decorations.push({ text: `${g} · ${ids.length}`, x: cx, y: cy - r - 8, icon: known.find((k) => k.name === g)?.icon });
  }
  const stageHeight = phone ? Math.max(height, insets.top + contentHeight + insets.bottom + gap) : Math.max(height, insets.top + contentHeight + insets.bottom);
  // A desktop row opens at its left end, on the biggest ball; a widened phone column opens centered on itself.
  const scrollLeft = phone && stageW > W ? insets.left + stageW / 2 - width / 2 : 0;
  return { targets, stageHeight, stageWidth: stageW + insets.left + insets.right, scrollLeft, decorations, balls };
}

/** Gap between a label and the dots it names. */
const LABEL_GAP = 8;
/** Height of a 15px title line. */
const LABEL_HEIGHT = 18;

/**
 * Where the k-th of n dots sits in a slot `deep` dots across, in pitches: `along` counts stacks from the axis out,
 * `across` is the offset from the slot's middle. The last stack, if partial, is centered (a lone top dot sits mid-column).
 */
function stackOf(k: number, n: number, deep: number): { along: number; across: number } {
  const along = Math.floor(k / deep);
  const inStack = Math.min(deep, n - along * deep);
  return { along, across: (k % deep) - (inStack - 1) / 2 };
}

/**
 * A histogram: one slot per year on a true axis from the earliest to the latest founding year, empty years kept,
 * oldest first, and an "Unknown" slot at the end when a company has no year. Each slot's count sits at the tip of its
 * dots and its year at the base.
 * - Desktop: columns 2 dots wide filling bottom-up. A row of columns wider than the screen extends the stage to the
 *   right, and the view opens at the right end, on the newest years, where most companies are.
 * - Phone: the axis turns into one row per year, top to bottom, filling from the left edge. Rows are as many dots deep
 *   as it takes for the longest one to fit the screen width, so nothing pans sideways.
 */
function layoutYears(years: (number | undefined)[], viewport: Viewport): LensLayout {
  const { width, height, insets } = viewport;
  const W = width - insets.left - insets.right;
  const H = height - insets.top - insets.bottom;
  const device = deviceOf(viewport);
  const phone = device === "phone";
  const radius = phone ? dot.radiusPhone : dot.radiusDesktop;
  const pitch = 2 * (radius + physics.collidePad); // dot centers this close never collide
  const known = years.filter((y): y is number => y !== undefined);
  const first = Math.min(...known), last = Math.max(...known);
  const slots: { label: string; ids: number[] }[] = known.length
    ? Array.from({ length: last - first + 1 }, (_, i) => ({ label: String(first + i), ids: [] }))
    : [];
  if (years.includes(undefined)) slots.push({ label: "Unknown", ids: [] });
  years.forEach((y, i) => slots[y === undefined ? slots.length - 1 : y - first].ids.push(i));
  const longest = Math.max(...slots.map((s) => s.ids.length));

  const targets: (Point | null)[] = Array(years.length).fill(null);
  const decorations: Decoration[] = [];
  const margin = SIDE_MARGIN[device];
  const gap = pitch * 0.5; // between slots; twice that sets Unknown apart from the axis

  if (phone) {
    const yearW = Math.max(...slots.map((s) => labelWidth(s.label)));
    const countW = labelWidth(String(longest));
    const room = W - 2 * margin - yearW - countW; // for the dots, edge to edge
    const perRow = Math.max(1, Math.floor((room - 2 * radius) / pitch) + 1);
    const deep = Math.ceil(longest / perRow);
    const rowH = (deep - 1) * pitch + 2 * radius;
    const x0 = insets.left + margin + yearW + radius;
    let top = insets.top + gap;
    for (const s of slots) {
      if (s.label === "Unknown") top += gap;
      s.ids.forEach((id, k) => {
        const { along, across } = stackOf(k, s.ids.length, deep);
        targets[id] = { x: x0 + along * pitch, y: top + rowH / 2 + across * pitch };
      });
      const mid = top + rowH / 2 + LABEL_HEIGHT / 2;
      decorations.push({ text: s.label, x: insets.left + margin + (yearW - LABEL_GAP) / 2, y: mid });
      if (s.ids.length) {
        const count = String(s.ids.length);
        const end = x0 + (Math.ceil(s.ids.length / deep) - 1) * pitch + radius;
        decorations.push({ text: count, x: end + LABEL_GAP / 2 + labelWidth(count) / 2, y: mid });
      }
      top += rowH + gap;
    }
    return { targets, stageHeight: Math.max(height, top + insets.bottom), stageWidth: width, scrollLeft: 0, decorations, balls: [] };
  }

  const slotW = 2 * pitch + gap; // two dots and the gap to the next column
  const rowW = slots.length * slotW - gap + (slots.at(-1)?.label === "Unknown" ? gap : 0);
  const stageW = Math.max(W, rowW + 2 * margin);
  const tallest = (Math.ceil(longest / 2) - 1) * pitch + 2 * radius;
  const blockH = LABEL_HEIGHT + LABEL_GAP + tallest + LABEL_GAP + LABEL_HEIGHT;
  const blockTop = insets.top + Math.max(LABEL_GAP, (H - blockH) / 2);
  const base = blockTop + LABEL_HEIGHT + LABEL_GAP + tallest - radius; // center of every column's bottom dot
  let x = insets.left + (stageW - rowW) / 2;
  for (const s of slots) {
    if (s.label === "Unknown") x += gap;
    const center = x + slotW / 2 - gap / 2;
    s.ids.forEach((id, k) => {
      const { along, across } = stackOf(k, s.ids.length, 2);
      targets[id] = { x: center + across * pitch, y: base - along * pitch };
    });
    if (s.ids.length) decorations.push({ text: String(s.ids.length), x: center, y: base - (Math.ceil(s.ids.length / 2) - 1) * pitch - radius - LABEL_GAP });
    decorations.push({ text: s.label, x: center, y: base + radius + LABEL_GAP + LABEL_HEIGHT });
    x += slotW;
  }
  const stageWidth = stageW + insets.left + insets.right;
  return {
    targets,
    stageHeight: Math.max(height, blockTop + blockH + LABEL_GAP + insets.bottom),
    stageWidth,
    scrollLeft: stageWidth > width ? stageWidth - width : 0,
    decorations,
    balls: [],
  };
}
