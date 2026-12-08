import { describe, expect, it } from "vitest";
import { layoutLens, type LensCompany, type Place, type Status, type Viewport } from "./lens";
import { SECTORS } from "../sectors";
import { dot } from "./config";
import { project } from "./place";

const insets = { top: 0, right: 0, bottom: 0, left: 0 };
const sizes = [22, 19, 14, 14, 10, 10, 8, 8, 7, 7, 4, 4, 3]; // the real Sector counts
const sectorOf = (i: number) => SECTORS[sizes.findIndex((_, s) => i < sizes.slice(0, s + 1).reduce((a, b) => a + b, 0))].name;
// The real Status mix: 6 acquired and still active, 2 in stealth, 1 inactive, and 1 closed after being acquired (Hyperplane).
const statusOf = (i: number): Status => (i < 126 ? "active" : i < 128 ? "stealth" : i === 128 ? "inactive" : "closed");
const acquirerOf = (i: number) => (i >= 120 && i < 126) || i === 129 ? "Acquirer" : undefined;
// The real founding years: 2010 to 2026, none in 2011, 2012 or 2015, and 21 in 2021.
const yearCounts: [number, number][] = [
  [2010, 1], [2013, 1], [2014, 1], [2016, 1], [2017, 4], [2018, 9], [2019, 11], [2020, 15],
  [2021, 21], [2022, 19], [2023, 12], [2024, 15], [2025, 13], [2026, 7],
];
const years = yearCounts.flatMap(([y, n]) => Array<number>(n).fill(y));
const companies: LensCompany[] = Array.from({ length: 130 }, (_, i) => ({
  fund: i < 79 ? "I" : "II",
  sector: sectorOf(i),
  status: statusOf(i),
  acquirer: acquirerOf(i),
  yearFounded: years[i],
}));
const bars = { top: 56, right: 0, bottom: 90, left: 0 };
const desktop: Viewport = { width: 1500, height: 900, insets: bars };
const phone: Viewport = { width: 320, height: 568, insets: { top: 56, right: 0, bottom: 110, left: 0 } };

describe("Float Lens layout", () => {
  it.each([desktop, phone])("gives every dot no target and a stage as tall as the viewport", (viewport) => {
    const layout = layoutLens("float", companies, viewport);
    expect(layout.targets).toHaveLength(130);
    expect(layout.targets.every((t) => t === null)).toBe(true);
    expect(layout.stageHeight).toBe(viewport.height);
    expect(layout.decorations).toEqual([]);
  });
});

describe("Fund Lens layout", () => {
  it.each([desktop, phone])("gives every dot one target and one titled ball per Fund", (viewport) => {
    const layout = layoutLens("fund", companies, viewport);
    expect(layout.targets).toHaveLength(130);
    expect(layout.targets.every((t) => t !== null)).toBe(true);
    expect(layout.decorations.map((d) => d.text)).toEqual(["Fund I · 79", "Fund II · 51"]);
  });

  it("fits one screen on desktop and scrolls on a phone, keeping both balls clear of the bars", () => {
    expect(layoutLens("fund", companies, desktop).stageHeight).toBe(desktop.height);
    const { balls, stageHeight, stageWidth } = layoutLens("fund", companies, phone);
    expect(stageHeight).toBeGreaterThan(phone.height);
    for (const b of balls) {
      expect(b.x - b.radius).toBeGreaterThanOrEqual(phone.insets.left);
      expect(b.x + b.radius).toBeLessThanOrEqual(stageWidth - phone.insets.right);
      expect(b.y - b.radius).toBeGreaterThan(phone.insets.top);
      expect(b.y + b.radius).toBeLessThanOrEqual(stageHeight - phone.insets.bottom);
    }
  });

  it("puts the Funds side by side on a wide viewport and stacked on a tall one", () => {
    const [a, b] = layoutLens("fund", companies, desktop).decorations;
    expect(a.x).toBeLessThan(b.x);
    const [c, d] = layoutLens("fund", companies, phone).decorations;
    expect(c.y).toBeLessThan(d.y);
    expect(c.x).toBeCloseTo(d.x);
  });
});

describe("Sector Lens layout", () => {
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

  it.each([desktop, phone])("lands each dot in its own Sector's ball", (viewport) => {
    const { targets, balls } = layoutLens("sector", companies, viewport);
    expect(balls).toHaveLength(SECTORS.length);
    companies.forEach((c, i) => {
      const ball = balls.find((b) => b.key === c.sector)!;
      expect(targets[i]).not.toBeNull();
      expect(dist(targets[i]!, ball)).toBeLessThanOrEqual(ball.radius);
    });
  });

  it.each([desktop, phone])("keeps balls apart from one another and from the bars", (viewport) => {
    const { balls, stageHeight, stageWidth } = layoutLens("sector", companies, viewport);
    for (const [i, a] of balls.entries()) {
      for (const b of balls.slice(i + 1)) expect(dist(a, b)).toBeGreaterThan(a.radius + b.radius);
      expect(a.x - a.radius).toBeGreaterThanOrEqual(viewport.insets.left);
      expect(a.x + a.radius).toBeLessThanOrEqual(stageWidth - viewport.insets.right);
      expect(a.y + a.radius).toBeLessThanOrEqual(stageHeight - viewport.insets.bottom);
    }
  });

  it.each([desktop, phone])("gives every Sector one title with an icon, above its ball and below the top bar", (viewport) => {
    const { decorations, balls } = layoutLens("sector", companies, viewport);
    expect(decorations).toHaveLength(SECTORS.length);
    for (const s of SECTORS) {
      const matches = decorations.filter((d) => d.text.startsWith(`${s.name} · `));
      expect(matches).toHaveLength(1);
      expect(matches[0].icon).toBe(s.icon);
      const ball = balls.find((b) => b.key === s.name)!;
      expect(matches[0].y).toBeLessThan(ball.y - ball.radius);
      expect(matches[0].y - 46).toBeGreaterThanOrEqual(viewport.insets.top);
    }
  });

  it("fits one screen on desktop and grows taller than the screen on a phone", () => {
    expect(layoutLens("sector", companies, desktop).stageHeight).toBe(desktop.height);
    expect(layoutLens("sector", companies, phone).stageHeight).toBeGreaterThan(phone.height);
  });

  it("keeps full-size balls on desktop and lets a narrow screen extend the stage to the right", () => {
    const wide = layoutLens("sector", companies, desktop);
    const narrow = layoutLens("sector", companies, { ...desktop, width: 1000 });
    expect(narrow.stageWidth).toBeGreaterThan(1000);
    expect(narrow.stageHeight).toBe(desktop.height);
    expect(narrow.balls.map((b) => b.radius)).toEqual(wide.balls.map((b) => b.radius));
    expect(layoutLens("float", companies, desktop).stageWidth).toBe(desktop.width);
  });

  it("lines the desktop balls up in one row, centered vertically in the free area", () => {
    const { balls } = layoutLens("sector", companies, desktop);
    expect(new Set(balls.map((b) => b.y)).size).toBe(1);
    const free = desktop.height - bars.top - bars.bottom;
    const tallest = Math.max(...balls.map((b) => b.radius));
    const blockTop = balls[0].y - tallest - 54;
    const blockBottom = balls[0].y + tallest;
    expect(bars.top + free / 2).toBeCloseTo((blockTop + blockBottom) / 2, 0);
  });

  it("orders the desktop row from the biggest Sector on the left to the smallest on the right", () => {
    const { balls } = layoutLens("sector", companies, desktop);
    const byX = [...balls].sort((a, b) => a.x - b.x).map((b) => b.radius);
    expect(byX).toEqual([...byX].sort((a, b) => b - a));
  });

  it("stacks the phone balls in one column, biggest on top", () => {
    const { balls } = layoutLens("sector", companies, phone);
    const byY = [...balls].sort((a, b) => a.y - b.y).map((b) => b.radius);
    expect(byY).toEqual([...byY].sort((a, b) => b - a));
    expect(new Set(balls.map((b) => b.x)).size).toBe(1);
  });
});

describe("Status Lens layout", () => {
  it.each([desktop, phone])("titles one ball per Status group with its count, biggest first", (viewport) => {
    const { decorations } = layoutLens("status", companies, viewport);
    expect(decorations.map((d) => d.text)).toEqual([
      "Active · 120",
      "Acquired · 7",
      "Stealth · 2",
      "Inactive · 1",
    ]);
  });

  it.each([desktop, phone])("puts a company that was acquired and then closed in Acquired, not Closed", (viewport) => {
    const { targets, balls } = layoutLens("status", companies, viewport);
    const acquired = balls.find((b) => b.key === "Acquired")!;
    expect(Math.hypot(targets[129]!.x - acquired.x, targets[129]!.y - acquired.y)).toBeLessThanOrEqual(acquired.radius);
    expect(balls.map((b) => b.key)).not.toContain("Closed");
  });

  it("keeps a closed company with no acquirer in Closed", () => {
    const shutDown = companies.map((c, i) => (i === 129 ? { ...c, acquirer: undefined } : c));
    const { balls, decorations } = layoutLens("status", shutDown, desktop);
    expect(balls.map((b) => b.key)).toContain("Closed");
    expect(decorations.map((d) => d.text)).toContain("Closed · 1");
  });

  it("leaves out a Status group with no companies", () => {
    const allActive = companies.map((c) => ({ ...c, status: "active" as const, acquirer: undefined }));
    const { balls, decorations } = layoutLens("status", allActive, desktop);
    expect(balls.map((b) => b.key)).toEqual(["Active"]);
    expect(decorations.map((d) => d.text)).toEqual(["Active · 130"]);
  });

  it("lines the balls up in one row on desktop and stacks them in one column on a phone", () => {
    const row = layoutLens("status", companies, desktop).balls;
    expect(new Set(row.map((b) => b.y)).size).toBe(1);
    expect(row.map((b) => b.x)).toEqual([...row.map((b) => b.x)].sort((a, b) => a - b));
    const column = layoutLens("status", companies, phone).balls;
    expect(new Set(column.map((b) => b.x)).size).toBe(1);
    expect(column.map((b) => b.y)).toEqual([...column.map((b) => b.y)].sort((a, b) => a - b));
  });

  it("widens a phone stage to fit a ball wider than the screen, so the view pans sideways", () => {
    const { balls, stageWidth } = layoutLens("status", companies, phone);
    expect(stageWidth).toBeGreaterThan(phone.width);
    for (const b of balls) {
      expect(b.x - b.radius).toBeGreaterThanOrEqual(phone.insets.left);
      expect(b.x + b.radius).toBeLessThanOrEqual(stageWidth - phone.insets.right);
    }
  });

  it("opens a widened phone stage centered on its column, and a desktop row at its left end", () => {
    const tall = layoutLens("status", companies, phone);
    expect(tall.scrollLeft + phone.width / 2).toBeCloseTo(tall.balls[0].x);
    expect(layoutLens("sector", companies, { ...desktop, width: 1000 }).scrollLeft).toBe(0);
    expect(layoutLens("float", companies, phone).scrollLeft).toBe(0);
  });
});

describe("Founding year Lens layout", () => {
  const texts = (viewport: Viewport) => layoutLens("founding-year", companies, viewport).decorations.map((d) => d.text);

  it.each([desktop, phone])("labels one slot per year from 2010 to 2026, empty years included", (viewport) => {
    const yearLabels = texts(viewport).filter((t) => /^\d{4}$/.test(t));
    expect(yearLabels).toEqual(Array.from({ length: 17 }, (_, i) => String(2010 + i)));
  });

  const layout = (viewport: Viewport) => layoutLens("founding-year", companies, viewport);
  const label = (viewport: Viewport, text: string) => layout(viewport).decorations.find((d) => d.text === text)!;
  const dotsOf = (viewport: Viewport, year: number) => layout(viewport).targets.filter((_, i) => companies[i].yearFounded === year).map((t) => t!);

  it.each([desktop, phone])("gives every dot a target, none overlapping another", (viewport) => {
    const { targets } = layout(viewport);
    const radius = viewport === phone ? dot.radiusPhone : dot.radiusDesktop;
    expect(targets.every((t) => t !== null)).toBe(true);
    for (const [i, a] of targets.entries()) for (const b of targets.slice(i + 1)) expect(Math.hypot(a!.x - b!.x, a!.y - b!.y)).toBeGreaterThanOrEqual(2 * radius);
  });

  it("stacks each year in a column 2 dots wide, filling bottom-up, 2021 standing 11 dots tall", () => {
    const dots = dotsOf(desktop, 2021);
    expect(new Set(dots.map((d) => d.x)).size).toBe(3); // two lanes, and the odd top dot in the middle
    expect(new Set(dots.map((d) => d.y)).size).toBe(11);
    expect(dots[0].y).toBeGreaterThan(dots[2].y);
    expect(Math.max(...dotsOf(desktop, 2026).map((d) => d.y))).toBeCloseTo(Math.max(...dots.map((d) => d.y)));
  });

  it("spaces the columns on a true axis, oldest on the left, empty years kept as gaps", () => {
    const x = (year: string) => label(desktop, year).x;
    const step = x("2011") - x("2010");
    expect(step).toBeGreaterThan(0);
    for (let y = 2011; y <= 2026; y++) expect(x(String(y)) - x(String(y - 1))).toBeCloseTo(step);
  });

  it("draws each column's count above it and its year below it, empty years with no count", () => {
    const dots = dotsOf(desktop, 2021);
    expect(label(desktop, "21").y).toBeLessThan(Math.min(...dots.map((d) => d.y)) - dot.radiusDesktop);
    expect(label(desktop, "2021").y).toBeGreaterThan(Math.max(...dots.map((d) => d.y)) + dot.radiusDesktop);
    expect(label(desktop, "21").x).toBeCloseTo(label(desktop, "2021").x);
    expect(layout(desktop).decorations).toHaveLength(17 + 14);
  });

  it("fits the busiest year on a 1500px screen without scrolling down, clear of the bars", () => {
    const { stageHeight, targets, decorations } = layout(desktop);
    expect(stageHeight).toBe(desktop.height);
    for (const t of targets) expect(t!.y + dot.radiusDesktop).toBeLessThanOrEqual(desktop.height - bars.bottom);
    for (const d of decorations) expect(d.y - 18).toBeGreaterThanOrEqual(bars.top); // a label is a 15px line, drawn up from its y
  });

  it("extends a desktop axis wider than the screen to the right and opens on the newest years", () => {
    const { stageWidth, scrollLeft } = layout(desktop);
    expect(stageWidth).toBeGreaterThan(desktop.width);
    expect(scrollLeft).toBe(stageWidth - desktop.width);
    expect(label(desktop, "2026").x).toBeLessThan(stageWidth);
  });

  it("turns the axis into rows on a phone, oldest on top, 3 dots deep so 2021 is 7 dots long and nothing pans", () => {
    const { stageWidth, scrollLeft, targets, decorations } = layout(phone);
    expect(stageWidth).toBe(phone.width);
    expect(scrollLeft).toBe(0);
    for (const t of targets) expect(t!.x + dot.radiusPhone).toBeLessThanOrEqual(phone.width);
    for (const d of decorations) expect(d.x).toBeLessThan(phone.width);
    const dots = dotsOf(phone, 2021);
    expect(new Set(dots.map((d) => d.y)).size).toBe(3);
    expect(new Set(dots.map((d) => d.x)).size).toBe(7);
    expect(label(phone, "2010").y).toBeLessThan(label(phone, "2026").y);
    expect(label(phone, "2021").x).toBeLessThan(Math.min(...dots.map((d) => d.x)));
    expect(label(phone, "21").x).toBeGreaterThan(Math.max(...dots.map((d) => d.x)));
  });

  it("centers a row's last, partial stack across the row on a phone, as a lone top dot sits mid-column on desktop", () => {
    const row = dotsOf(phone, 2026); // 7 dots: two full stacks of 3, then 1
    const ys = [...new Set(row.map((d) => d.y))].sort((a, b) => a - b);
    expect(row[6].y).toBeCloseTo(ys[1]);
    const pair = dotsOf(phone, 2020).slice(-2).map((d) => d.y); // 15 dots: the last stack holds 3
    expect(pair[0]).not.toBeCloseTo(pair[1]);
  });

  it("puts a company with no founding year in an Unknown slot at the end, set apart from the axis", () => {
    const withUnknown = companies.map((c, i) => (i === 0 ? { ...c, yearFounded: undefined } : c));
    const labels = (viewport: Viewport) => layoutLens("founding-year", withUnknown, viewport).decorations;
    const at = (viewport: Viewport, text: string, axis: "x" | "y") => labels(viewport).find((d) => d.text === text)![axis];
    for (const [viewport, axis] of [[desktop, "x"], [phone, "y"]] as const) {
      expect(labels(viewport).filter((d) => !/^\d+$/.test(d.text)).map((d) => d.text)).toEqual(["Unknown"]);
      expect(labels(viewport).map((d) => d.text)).not.toContain("2010"); // the only 2010 company moved, so the axis starts at 2013
      const step = at(viewport, "2026", axis) - at(viewport, "2025", axis);
      expect(at(viewport, "Unknown", axis) - at(viewport, "2026", axis)).toBeGreaterThan(step);
    }
  });
});

describe("Place Lens layout: world level", () => {
  // The real spread: 97 in Brazil, 11 in the United States, 8 in Argentina, 5 each in Colombia and Mexico,
  // one each in France, Chile and Venezuela, and one company with no known place.
  const city = (country: string, name: string, lat: number, lon: number, state?: string): Place => ({ country, city: name, state, lat, lon });
  const SP = city("Brazil", "São Paulo", -23.55, -46.64, "SP");
  const BH = city("Brazil", "Belo Horizonte", -19.92, -43.94, "MG");
  const NY = city("United States", "New York", 40.71, -74.01);
  const SF = city("United States", "San Francisco", 37.77, -122.42);
  const BA = city("Argentina", "Buenos Aires", -34.61, -58.38);
  const BOG = city("Colombia", "Bogotá", 4.61, -74.08);
  const MEX = city("Mexico", "Mexico City", 19.43, -99.13);
  const PARIS = city("France", "Paris", 48.85, 2.35);
  const SCL = city("Chile", "Santiago", -33.46, -70.65);
  const CCS = city("Venezuela", "Caracas", 10.49, -66.88);
  const spread: [Place | undefined, number][] = [
    [SP, 90], [BH, 7], [NY, 6], [SF, 5], [BA, 8], [BOG, 5], [MEX, 5], [PARIS, 1], [SCL, 1], [CCS, 1], [undefined, 1],
  ];
  const places = spread.flatMap(([p, n]) => Array<Place | undefined>(n).fill(p));
  const placed: LensCompany[] = companies.map((c, i) => ({ ...c, place: places[i] }));
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

  it.each([desktop, phone])("gives one numbered Cluster per country with 3 or more companies", (viewport) => {
    const { clusters } = layoutLens("place", placed, viewport);
    expect(clusters!.map((c) => [c.label, c.count]).sort()).toEqual([
      ["Argentina", 8], ["Brazil", 97], ["Colombia", 5], ["Mexico", 5], ["United States", 11],
    ]);
    for (const c of clusters!) expect(c.ids).toHaveLength(c.count);
  });

  it("puts each Cluster in the middle of its country's land, not on its biggest city", () => {
    const { clusters, camera } = layoutLens("place", placed, desktop);
    const screen = (lon: number, lat: number) => {
      const p = project(lon, lat);
      return { x: p.x * camera!.k + camera!.x, y: p.y * camera!.k + camera!.y };
    };
    // Rough middles of each mainland, read off an atlas, against the city most of its companies are in.
    const middles: [string, [number, number], [number, number]][] = [
      ["Brazil", [-53, -11], [SP.lon, SP.lat]],
      ["Argentina", [-65, -35], [BA.lon, BA.lat]],
      ["United States", [-98, 39], [NY.lon, NY.lat]],
    ];
    for (const [country, middle, city] of middles) {
      const c = clusters!.find((x) => x.label === country)!;
      expect(dist(c, screen(...middle)), country).toBeLessThan(dist(c, screen(...city)) / 2);
    }
  });

  it.each([desktop, phone])("shows the Logo dots of a country with 1 or 2 companies, each with its own target", (viewport) => {
    const two = placed.map((c, i) => (i === 0 || i === 1 ? { ...c, place: PARIS } : c)); // Paris now holds 3: still a Cluster
    const pair = placed.map((c, i) => (i === 1 ? { ...c, place: SCL } : c)); // Chile now holds 2
    expect(layoutLens("place", two, viewport).clusters!.map((c) => c.label)).toContain("France");
    const { targets, clusters } = layoutLens("place", pair, viewport);
    expect(clusters!.map((c) => c.label)).not.toContain("Chile");
    const chile = pair.flatMap((c, i) => (c.place === SCL ? [i] : []));
    expect(chile).toHaveLength(2);
    for (const i of chile) expect(clusters!.some((c) => c.ids.includes(i))).toBe(false);
    expect(dist(targets[chile[0]]!, targets[chile[1]]!)).toBeGreaterThanOrEqual(2 * (viewport === phone ? dot.radiusPhone : dot.radiusDesktop));
  });

  it.each([desktop, phone])("folds each Cluster's dots into it: they target its center", (viewport) => {
    const { targets, clusters } = layoutLens("place", placed, viewport);
    for (const c of clusters!) for (const i of c.ids) expect(targets[i]).toEqual({ x: c.x, y: c.y });
  });

  it("grows a Cluster's radius with the square root of its count", () => {
    // 3, 12 and 48 companies: square roots √3, 2√3 and 4√3, so the second step is twice the first.
    const sized = companies.map((c, i) => ({ ...c, place: i < 3 ? SCL : i < 15 ? BOG : i < 63 ? SP : undefined }));
    const r = (country: string) => layoutLens("place", sized, desktop).clusters!.find((c) => c.label === country)!.radius;
    expect(r("Brazil") - r("Colombia")).toBeCloseTo(2 * (r("Colombia") - r("Chile")), 6);
    expect(r("Chile")).toBeGreaterThan(dot.radiusDesktop);
  });

  it.each([desktop, phone])("frames every placed company: all Clusters and dots sit inside the free area", (viewport) => {
    const { targets, clusters } = layoutLens("place", placed, viewport);
    const { width, height, insets } = viewport;
    const r = viewport === phone ? dot.radiusPhone : dot.radiusDesktop;
    const circles = [...clusters!.map((c) => ({ x: c.x, y: c.y, radius: c.radius })),
      ...targets.flatMap((t, i) => (t && placed[i].place ? [{ ...t, radius: r }] : []))];
    for (const c of circles) {
      expect(c.x - c.radius).toBeGreaterThanOrEqual(insets.left);
      expect(c.x + c.radius).toBeLessThanOrEqual(width - insets.right);
      expect(c.y - c.radius).toBeGreaterThanOrEqual(insets.top);
      expect(c.y + c.radius).toBeLessThanOrEqual(height - insets.bottom);
    }
    // The camera itself puts every placed company's own point on screen, inside the free area.
    const { camera } = layoutLens("place", placed, viewport);
    for (const c of placed.filter((c) => c.place)) {
      const p = project(c.place!.lon, c.place!.lat);
      const x = p.x * camera!.k + camera!.x, y = p.y * camera!.k + camera!.y;
      expect(x).toBeGreaterThanOrEqual(insets.left);
      expect(x).toBeLessThanOrEqual(width - insets.right);
      expect(y).toBeGreaterThanOrEqual(insets.top);
      expect(y).toBeLessThanOrEqual(height - insets.bottom);
    }
    // Paris stays in the frame, so the frame spans the Atlantic: São Paulo and Paris both on screen, far apart.
    const paris = targets[placed.findIndex((c) => c.place === PARIS)]!;
    expect(paris.x).toBeGreaterThan(clusters!.find((c) => c.label === "Brazil")!.x);
  });

  it.each([desktop, phone])("puts the companies with no place in a titled HQ-unknown tray in a corner", (viewport) => {
    const { targets, tray, decorations } = layoutLens("place", placed, viewport);
    const i = placed.findIndex((c) => !c.place);
    expect(tray).toBeDefined();
    expect(dist(targets[i]!, tray!)).toBeLessThan(viewport === phone ? 40 : 60);
    expect(decorations.map((d) => d.text)).toContain("HQ unknown · 1");
    expect(layoutLens("place", placed.filter((c) => c.place), viewport).tray).toBeUndefined();
  });

  it.each([desktop, phone])("names each country with companies right beside its Cluster or its dots", (viewport) => {
    const { decorations, clusters, targets } = layoutLens("place", placed, viewport);
    const names = ["Argentina", "Brazil", "Chile", "Colombia", "France", "Mexico", "United States", "Venezuela"];
    expect(decorations.map((d) => d.text).filter((t) => !t.startsWith("HQ unknown")).sort()).toEqual(names);
    const near = (name: string, p: { x: number; y: number }, reach: number) => {
      const d = decorations.find((x) => x.text === name)!;
      expect(dist({ x: d.x, y: d.y - 9 }, p), name).toBeLessThan(reach + name.length * 4 + 30);
    };
    const brazil = clusters!.find((c) => c.label === "Brazil")!;
    near("Brazil", brazil, brazil.radius);
    near("France", targets[placed.findIndex((c) => c.place === PARIS)]!, viewport === phone ? dot.radiusPhone : dot.radiusDesktop);
  });

  it("puts a name below its Cluster when there is room", () => {
    const { decorations, clusters } = layoutLens("place", placed, desktop);
    const brazil = clusters!.find((c) => c.label === "Brazil")!;
    const label = decorations.find((d) => d.text === "Brazil")!;
    expect(label.x).toBeCloseTo(brazil.x);
    expect(label.y).toBeGreaterThan(brazil.y + brazil.radius);
  });

  it.each([desktop, phone])("keeps every country name off the Clusters (Venezuela's dot sits right by Colombia's)", (viewport) => {
    const { decorations, clusters } = layoutLens("place", placed, viewport);
    for (const d of decorations) {
      // The name's box: about 8px per letter wide, 18px tall, anchored at its bottom middle.
      const box = { x0: d.x - d.text.length * 4, x1: d.x + d.text.length * 4, y0: d.y - 18, y1: d.y };
      for (const c of clusters!) {
        const nx = Math.max(box.x0, Math.min(c.x, box.x1)), ny = Math.max(box.y0, Math.min(c.y, box.y1));
        expect(Math.hypot(nx - c.x, ny - c.y), `${d.text} on ${c.label}`).toBeGreaterThanOrEqual(c.radius);
      }
    }
  });

  it.each([desktop, phone])("keeps Clusters, loose dots and the tray apart (Argentina's Cluster sits right by Brazil's)", (viewport) => {
    const { clusters, targets, tray } = layoutLens("place", placed, viewport);
    const r = viewport === phone ? dot.radiusPhone : dot.radiusDesktop;
    const loose = targets.filter((_, i) => placed[i].place && !clusters!.some((c) => c.ids.includes(i))).map((t) => ({ ...t!, radius: r }));
    const circles = [...clusters!, ...loose, { ...tray!, radius: r }];
    circles.forEach((a, i) => circles.slice(i + 1).forEach((b) => expect(dist(a, b)).toBeGreaterThanOrEqual(a.radius + b.radius)));
  });

  it.each([desktop, phone])("keeps country names off one another and off the loose dots", (viewport) => {
    const { decorations, clusters, targets } = layoutLens("place", placed, viewport);
    const r = viewport === phone ? dot.radiusPhone : dot.radiusDesktop;
    const boxes = decorations.map((d) => ({ text: d.text, x0: d.x - d.text.length * 4, x1: d.x + d.text.length * 4, y0: d.y - 16, y1: d.y }));
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b) => expect(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0, `${a.text} on ${b.text}`).toBe(true)),
    );
    const loose = targets.filter((_, i) => placed[i].place && !clusters!.some((c) => c.ids.includes(i)));
    for (const a of boxes)
      for (const t of loose) {
        const nx = Math.max(a.x0, Math.min(t!.x, a.x1)), ny = Math.max(a.y0, Math.min(t!.y, a.y1));
        expect(Math.hypot(nx - t!.x, ny - t!.y), `${a.text} on a dot`).toBeGreaterThanOrEqual(r);
      }
  });

  it.each([desktop, phone])("gives every dot a target and keeps a stage the size of the viewport", (viewport) => {
    const layout = layoutLens("place", placed, viewport);
    expect(layout.targets.every((t) => t !== null)).toBe(true);
    expect([layout.stageWidth, layout.stageHeight]).toEqual([viewport.width, viewport.height]);
  });
});

describe("Place Lens layout: drill-down", () => {
  // The real places: São Paulo state holds 81 (76 in São Paulo city alone), the United States 11 across five cities.
  const city = (country: string, name: string, lat: number, lon: number, state?: string): Place => ({ country, city: name, state, lat, lon });
  const SP = city("Brazil", "São Paulo", -23.55, -46.64, "SP");
  const BARUERI = city("Brazil", "Barueri", -23.51, -46.88, "SP");
  const CAMPINAS = city("Brazil", "Campinas", -22.91, -47.06, "SP");
  const SJC = city("Brazil", "São José dos Campos", -23.18, -45.89, "SP");
  const RIO = city("Brazil", "Rio de Janeiro", -22.91, -43.18, "RJ");
  const CWB = city("Brazil", "Curitiba", -25.43, -49.27, "PR");
  const UDI = city("Brazil", "Uberlândia", -18.92, -48.28, "MG");
  const BH = city("Brazil", "Belo Horizonte", -19.92, -43.94, "MG");
  const FLN = city("Brazil", "Florianópolis", -27.6, -48.55, "SC");
  const NY = city("United States", "New York", 40.71, -74.01);
  const SF = city("United States", "San Francisco", 37.77, -122.42);
  const ATL = city("United States", "Atlanta", 33.75, -84.39);
  const PA = city("United States", "Palo Alto", 37.44, -122.14);
  const MIA = city("United States", "Miami", 25.77, -80.19);
  const BA = city("Argentina", "Buenos Aires", -34.61, -58.38);
  const ROS = city("Argentina", "Rosario", -32.95, -60.64);
  const MEX = city("Mexico", "Mexico City", 19.43, -99.13);
  const BOG = city("Colombia", "Bogotá", 4.61, -74.08);
  const MDE = city("Colombia", "Medellín", 6.25, -75.56);
  const PARIS = city("France", "Paris", 48.85, 2.35);
  const SCL = city("Chile", "Santiago", -33.46, -70.65);
  const CCS = city("Venezuela", "Caracas", 10.49, -66.88);
  const spread: [Place | undefined, number][] = [
    [SP, 76], [BARUERI, 2], [CAMPINAS, 2], [SJC, 1], [RIO, 7], [CWB, 4], [UDI, 2], [BH, 2], [FLN, 1],
    [NY, 5], [SF, 3], [ATL, 1], [PA, 1], [MIA, 1], [BA, 7], [ROS, 1], [MEX, 5], [BOG, 4], [MDE, 1],
    [PARIS, 1], [SCL, 1], [CCS, 1], [undefined, 1],
  ];
  const places = spread.flatMap(([p, n]) => Array<Place | undefined>(n).fill(p));
  const placed: LensCompany[] = companies.map((c, i) => ({ ...c, place: places[i] }));
  const radiusOf = (viewport: Viewport) => (viewport === phone ? dot.radiusPhone : dot.radiusDesktop);
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const sorted = (clusters: { label: string; count: number }[]) => clusters.map((c) => [c.label, c.count]).sort();

  it.each([desktop, phone])("opens Brazil into one Cluster per state with 3 or more companies", (viewport) => {
    const { clusters, targets } = layoutLens("place", placed, viewport, ["brazil"]);
    expect(sorted(clusters!)).toEqual([["Minas Gerais", 4], ["Paraná", 4], ["Rio de Janeiro", 7], ["São Paulo", 81]]);
    expect(clusters!.find((c) => c.label === "São Paulo")!.key).toBe("brazil/sp");
    // Santa Catarina's one company shows its dot.
    const fln = placed.findIndex((c) => c.place === FLN);
    expect(clusters!.some((c) => c.ids.includes(fln))).toBe(false);
    expect(targets[fln]).not.toBeNull();
  });

  it.each([desktop, phone])("opens any other country into one Cluster per city with 3 or more companies", (viewport) => {
    const { clusters, targets, away } = layoutLens("place", placed, viewport, ["united-states"]);
    expect(sorted(clusters!)).toEqual([["New York", 5], ["San Francisco", 3]]);
    expect(sorted(layoutLens("place", placed, viewport, ["colombia"]).clusters!)).toEqual([["Bogotá", 4]]);
    expect(layoutLens("place", placed, viewport, ["colombia"]).clusters![0].key).toBe("colombia/bogota");
    expect(clusters!.map((c) => c.key).sort()).toEqual(["united-states/new-york", "united-states/san-francisco"]);
    for (const p of [ATL, PA, MIA]) {
      const i = placed.findIndex((c) => c.place === p);
      expect(clusters!.some((c) => c.ids.includes(i)), p.city).toBe(false);
      expect(away).not.toContain(i);
      expect(targets[i]).not.toBeNull();
    }
  });

  const levels: string[][] = [[], ["brazil"], ["brazil", "sp"], ["brazil", "mg"], ["united-states"], ["argentina"], ["united-states", "new-york"]];

  it.each(levels.flatMap((l) => [[l, desktop], [l, phone]] as const))("never folds fewer than 3 companies into a Cluster at %j", (level, viewport) => {
    const { clusters, away } = layoutLens("place", placed, viewport, level);
    for (const c of clusters!) expect(c.count, c.label).toBeGreaterThanOrEqual(3);
    // Every company in the level is either in a Cluster or its own dot; groups of 1 or 2 are always dots.
    const shown = placed.flatMap((c, i) => (c.place && !away!.includes(i) ? [i] : []));
    const folded = clusters!.flatMap((c) => c.ids);
    const loose = shown.filter((i) => !folded.includes(i));
    expect(folded.length + loose.length).toBe(shown.length);
    if (level.length === 2) expect(clusters).toEqual([]);
  });

  it.each([desktop, phone])("lets every São Paulo dot out at the deepest level, each with its own spot on the stage", (viewport) => {
    const { targets, clusters, away, stageHeight, stageWidth } = layoutLens("place", placed, viewport, ["brazil", "sp"]);
    expect(clusters).toEqual([]);
    const own = placed.flatMap((c, i) => (c.place?.state === "SP" ? [i] : []));
    expect(own).toHaveLength(81);
    expect(away).toHaveLength(placed.filter((c) => c.place).length - 81);
    const r = radiusOf(viewport);
    // Packed like every ball Lens: targets nearly a dot apart (the collision force spreads them the last few px).
    const spots = own.map((i) => targets[i]!);
    spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => expect(dist(a, b)).toBeGreaterThanOrEqual(1.8 * r)));
    for (const p of spots) {
      expect(p.x - r).toBeGreaterThanOrEqual(0);
      expect(p.x + r).toBeLessThanOrEqual(stageWidth);
      expect(p.y - r).toBeGreaterThanOrEqual(viewport.insets.top);
      expect(p.y + r).toBeLessThanOrEqual(stageHeight - viewport.insets.bottom);
    }
    // On desktop each city's dots gather round its own point (on a phone São Paulo's alone fill the width).
    const mid = (place: Place) => {
      const ps = placed.flatMap((c, i) => (c.place === place ? [targets[i]!] : []));
      return { x: ps.reduce((a, p) => a + p.x, 0) / ps.length, y: ps.reduce((a, p) => a + p.y, 0) / ps.length };
    };
    if (viewport === desktop) expect(mid(CAMPINAS).x).toBeLessThan(mid(SP).x); // Campinas lies west of São Paulo
  });

  it.each([desktop, phone])("packs each São Paulo city's dots into one round ball of its own, named right beside it", (viewport) => {
    const { targets, decorations } = layoutLens("place", placed, viewport, ["brazil", "sp"]);
    const r = radiusOf(viewport);
    const cities = [SP, BARUERI, CAMPINAS, SJC];
    const balls = cities.map((place) => {
      const ps = placed.flatMap((c, i) => (c.place === place ? [targets[i]!] : []));
      const center = { x: ps.reduce((a, p) => a + p.x, 0) / ps.length, y: ps.reduce((a, p) => a + p.y, 0) / ps.length };
      return { place, ps, center, radius: Math.max(...ps.map((p) => dist(p, center))) + r };
    });
    // Round and compact: São Paulo's 76 dots reach no further than a tightly packed disc of 76 would.
    const sp = balls[0];
    expect(sp.radius).toBeLessThan(Math.sqrt(76 / 0.75) * (r + 4) + r);
    // No ball reaches into another, so each city's dots read as its own group.
    balls.forEach((a, i) => balls.slice(i + 1).forEach((b) => expect(dist(a.center, b.center), `${a.place.city} into ${b.place.city}`).toBeGreaterThanOrEqual(a.radius + b.radius - r)));
    // Each city's name sits right by its ball.
    for (const b of balls) {
      const d = decorations.find((x) => x.text === b.place.city)!;
      expect(d, b.place.city).toBeDefined();
      expect(dist({ x: d.x, y: d.y - 9 }, b.center), b.place.city).toBeLessThan(b.radius + b.place.city.length * 4 + 30);
    }
  });

  it.each([desktop, phone])("keeps the São Paulo dots off the HQ-unknown tray and its title", (viewport) => {
    const { targets, decorations, tray } = layoutLens("place", placed, viewport, ["brazil", "sp"]);
    const r = radiusOf(viewport);
    const title = decorations.find((d) => d.text.startsWith("HQ unknown"))!;
    const box = { x0: title.x - title.text.length * 4, x1: title.x + title.text.length * 4, y0: title.y - 16, y1: title.y };
    for (const i of placed.flatMap((c, i) => (c.place?.state === "SP" ? [i] : []))) {
      const t = targets[i]!;
      expect(Math.hypot(Math.max(box.x0, Math.min(t.x, box.x1)) - t.x, Math.max(box.y0, Math.min(t.y, box.y1)) - t.y)).toBeGreaterThanOrEqual(r);
      expect(dist(t, tray!)).toBeGreaterThanOrEqual(2 * r);
    }
  });

  it.each([desktop, phone])("frames each level's companies, zooming in at every step", (viewport) => {
    const zooms = [[], ["brazil"], ["brazil", "sp"]].map((level) => {
      // On a phone São Paulo's ball widens the stage (the view pans), so the frame is the stage's.
      const { camera, stageWidth: width } = layoutLens("place", placed, viewport, level);
      const { height, insets } = viewport;
      for (const c of placed.filter((c) => c.place && (level.length < 1 || c.place.country === "Brazil") && (level.length < 2 || c.place.state === "SP"))) {
        const p = project(c.place!.lon, c.place!.lat);
        const x = p.x * camera!.k + camera!.x, y = p.y * camera!.k + camera!.y;
        expect(x, c.place!.city).toBeGreaterThanOrEqual(insets.left);
        expect(x, c.place!.city).toBeLessThanOrEqual(width - insets.right);
        expect(y, c.place!.city).toBeGreaterThanOrEqual(insets.top);
        expect(y, c.place!.city).toBeLessThanOrEqual(height - insets.bottom);
      }
      return camera!.k;
    });
    expect(zooms[1]).toBeGreaterThan(zooms[0]);
    expect(zooms[2]).toBeGreaterThan(zooms[1]);
  });

  it("keeps a lone city from filling the screen: New York's frame is wider than the city", () => {
    const { camera } = layoutLens("place", placed, desktop, ["united-states", "new-york"]);
    // One degree of longitude at New York stays a small part of the 1500px screen.
    const a = project(-74, 40.7), b = project(-73, 40.7);
    expect((b.x - a.x) * camera!.k).toBeLessThan(desktop.width / 2);
  });

  it.each([desktop, phone])("sends the companies outside the level away and keeps the HQ-unknown tray", (viewport) => {
    const { away, tray, targets } = layoutLens("place", placed, viewport, ["argentina"]);
    const outside = placed.flatMap((c, i) => (c.place && c.place.country !== "Argentina" ? [i] : []));
    expect(away).toEqual(outside);
    expect(tray).toBeDefined();
    const unknown = placed.findIndex((c) => !c.place);
    expect(dist(targets[unknown]!, tray!)).toBeLessThan(viewport === phone ? 40 : 60);
  });

  it("draws the Brazilian state outlines only inside Brazil", () => {
    expect(layoutLens("place", placed, desktop, []).states).toBe(false);
    expect(layoutLens("place", placed, desktop, ["brazil"]).states).toBe(true);
    expect(layoutLens("place", placed, desktop, ["brazil", "rj"]).states).toBe(true);
    expect(layoutLens("place", placed, desktop, ["mexico"]).states).toBe(false);
  });

  it.each([["atlantis"], ["brazil", "xx"], ["sp"], ["brazil", "sp", "extra"]])("lays out the unknown level %j as the world", (...level) => {
    const world = layoutLens("place", placed, desktop, []);
    expect(layoutLens("place", placed, desktop, level)).toEqual(world);
  });
});
