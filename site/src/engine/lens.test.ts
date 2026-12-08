import { describe, expect, it } from "vitest";
import { layoutLens, type LensCompany, type Status, type Viewport } from "./lens";
import { SECTORS } from "../sectors";

const insets = { top: 0, right: 0, bottom: 0, left: 0 };
const sizes = [22, 19, 14, 14, 10, 10, 8, 8, 7, 7, 4, 4, 3]; // the real Sector counts
const sectorOf = (i: number) => SECTORS[sizes.findIndex((_, s) => i < sizes.slice(0, s + 1).reduce((a, b) => a + b, 0))].name;
// The real Status mix: 6 acquired and still active, 2 in stealth, 1 inactive, and 1 closed after being acquired (Hyperplane).
const statusOf = (i: number): Status => (i < 126 ? "active" : i < 128 ? "stealth" : i === 128 ? "inactive" : "closed");
const acquirerOf = (i: number) => (i >= 120 && i < 126) || i === 129 ? "Acquirer" : undefined;
const companies: LensCompany[] = Array.from({ length: 130 }, (_, i) => ({
  fund: i < 79 ? "I" : "II",
  sector: sectorOf(i),
  status: statusOf(i),
  acquirer: acquirerOf(i),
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
      "Active (independent) · 120",
      "Active (acquired) · 6",
      "Stealth · 2",
      "Inactive · 1",
      "Closed · 1",
    ]);
  });

  it.each([desktop, phone])("puts a closed company that was acquired in Closed, not Active (acquired)", (viewport) => {
    const { targets, balls } = layoutLens("status", companies, viewport);
    const closed = balls.find((b) => b.key === "Closed")!;
    expect(Math.hypot(targets[129]!.x - closed.x, targets[129]!.y - closed.y)).toBeLessThanOrEqual(closed.radius);
  });

  it("leaves out a Status group with no companies", () => {
    const allActive = companies.map((c) => ({ ...c, status: "active" as const, acquirer: undefined }));
    const { balls, decorations } = layoutLens("status", allActive, desktop);
    expect(balls.map((b) => b.key)).toEqual(["Active (independent)"]);
    expect(decorations.map((d) => d.text)).toEqual(["Active (independent) · 130"]);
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
