// The engine: PixiJS stage + a d3-force simulation that never cools. Plain TypeScript, no Svelte.
// Float = random-walk drift + soft collisions + cursor push + soft walls. A Lens sets per-dot
// targets the simulation pulls toward (none for Float). The Place Lens adds a camera over a line map, Clusters
// that dots fold into (they shrink behind it), and drill levels that send the dots outside them away (they fade out
// beyond the frame). No dot is ever created or destroyed by a Lens.
import { Application, Assets, Circle, Container, Graphics, Rectangle, Sprite, Text, Texture } from "pixi.js";
import { forceCollide, forceSimulation, type Simulation, type SimulationNodeDatum } from "d3-force";
import { dot, physics, tokens } from "./config";
import { drawIcon } from "./icons";
import { deviceOf, layoutLens, type Decoration, type Insets, type LensCompany, type LensId, type Point, type Viewport } from "./lens";
import { frame, WORLD, type Camera, type Cluster } from "./place";
import { drawBrazilStates, drawWorld } from "./map";

export type EngineCompany = LensCompany & { slug: string; name: string; logoUrl: string };

type Node = SimulationNodeDatum & {
  company: EngineCompany;
  heading: number;
  home?: Point; // Float position before the last Lens switch
  target?: Point;
  delay: number;
  view: Container;
  art: Sprite; // the logo already clipped to a circle (baked once, so every dot is one cheap sprite)
  ring: Graphics;
  source: Texture; // the raw logo
  baked?: Texture;
  folded: boolean; // gathered into a Cluster: shrinks behind it once there
  away: boolean; // outside the Place drill level: fades out and leaves the frame
  hover: boolean;
};

/** How long the Place camera takes to ease from the whole world to its frame. */
const CAMERA_MS = 1200;
/** A folded dot's size, relative to a full one: small enough to hide behind its Cluster. */
const FOLDED_SCALE = 0.3;
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export class Engine {
  private app = new Application();
  private sim!: Simulation<Node, undefined>;
  private nodes: Node[] = [];
  private pointer: Point | null = null;
  private lens: LensId = "float";
  private place: string[] = []; // the Place drill level, as address slugs
  private lensStart = 0;
  private paused: Node | null = null;
  private viewport: Viewport = { width: 1, height: 1, insets: { top: 0, right: 0, bottom: 0, left: 0 } };
  private stageHeightPx = 1;
  private stageWidthPx = 1;
  private radius: number = dot.radiusDesktop;
  private dots = new Container();
  private titles = new Container(); // Lens decorations, above the dots
  private map = new Container(); // the Place line map, in map units under the camera, behind the dots
  private states: Graphics | null = null; // the Brazilian state lines, shown inside Brazil
  private clusters = new Container(); // Place Clusters, above the dots they fold
  private clusterAt = new Map<Container, Point>(); // each Cluster's center under the final camera
  /** The Place camera: eases from `from` to `to`, starting at `start`. */
  private camera: { from: Camera; to: Camera; start: number } | null = null;
  private host!: HTMLElement;
  private shrinkTimer = 0;

  /** Called when a Logo dot is clicked (the dot has already been paused). */
  onDotClick: (slug: string) => void = () => {};
  /** Called when a Place Cluster is clicked, with its level's address path ("brazil", "brazil/sp"). */
  onClusterClick: (key: string) => void = () => {};
  /** Called when empty canvas is clicked or tapped (not a dot, not a Cluster). */
  onBackgroundClick: () => void = () => {};

  async init(host: HTMLElement) {
    await this.app.init({
      width: host.clientWidth || 1,
      height: host.clientHeight || 1,
      background: tokens.cream,
      antialias: true,
      resolution: Math.min(2, window.devicePixelRatio || 1),
      autoDensity: true,
    });
    this.host = host;
    host.appendChild(this.app.canvas);
    // Pixi blocks touch scrolling on its canvas; allow vertical panning so a tall stage can scroll on phones.
    this.app.canvas.style.touchAction = "pan-y";
    this.app.stage.addChild(this.map, this.dots, this.clusters, this.titles);
    this.map.alpha = 0;

    this.sim = forceSimulation<Node>([])
      .alpha(1)
      .alphaDecay(0) // never cools down
      .alphaMin(0)
      .velocityDecay(physics.damping)
      .force("collide", forceCollide<Node>(this.collideRadius).strength(physics.collideStrength).iterations(2))
      .force("drift", () => this.drift())
      .force("lens", () => this.lensPull())
      .force("cursor", () => this.cursor())
      .force("walls", () => this.walls())
      .stop();

    this.setViewport(host.clientWidth, host.clientHeight, this.viewport.insets);

    const canvas = this.app.canvas;
    canvas.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") this.pointer = { x: e.offsetX, y: e.offsetY };
    });
    canvas.addEventListener("pointerleave", () => (this.pointer = null));
    // A tap on empty canvas gives a brief push at that point, so touch has a reaction too.
    canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      const hit = this.app.renderer.events.rootBoundary.hitTest(e.offsetX, e.offsetY);
      if (!hit || hit.parent !== this.dots) {
        this.pointer = { x: e.offsetX, y: e.offsetY };
        setTimeout(() => (this.pointer = null), 350);
      }
    });

    // A click that reaches the stage itself landed on empty canvas (dots and Clusters stop theirs).
    this.app.stage.eventMode = "static";
    this.app.stage.hitArea = { contains: () => true };
    this.app.stage.on("pointertap", (e) => {
      if (e.target === this.app.stage) this.onBackgroundClick();
    });

    // Fixed 60 Hz physics step (accumulator), so the feel is the same on 60/120/144 Hz screens.
    let acc = 0;
    this.app.ticker.add((t) => {
      acc = Math.min(acc + t.deltaMS, physics.stepMs * 4);
      while (acc >= physics.stepMs) {
        this.sim.tick();
        acc -= physics.stepMs;
      }
      this.moveCamera();
      for (const n of this.nodes) {
        n.view.position.set(n.x!, n.y!);
        const s = n.folded && this.near(n) ? FOLDED_SCALE : n.hover ? 1.12 : 1;
        n.view.scale.set(lerp(n.view.scale.x, s, 0.15));
        n.view.alpha = lerp(n.view.alpha, n.away ? 0 : 1, 0.08);
      }
    });
  }

  /** Create one Logo dot per company. Replaces any dots already there. */
  async load(companies: EngineCompany[]) {
    this.resume();
    this.dots.removeChildren().forEach((c) => c.destroy({ children: true }));
    const textures = await Promise.all(
      companies.map((c) =>
        Assets.load<Texture>(c.logoUrl.endsWith(".svg") ? { src: c.logoUrl, data: { resolution: 3 } } : c.logoUrl).catch(
          () => Texture.WHITE,
        ),
      ),
    );
    const { width, height } = this.viewport;
    this.nodes = companies.map((company, i) => {
      const view = new Container();
      const art = new Sprite();
      art.anchor.set(0.5);
      const ring = new Graphics();
      view.addChild(art, ring);
      view.eventMode = "static";
      view.cursor = "pointer";
      const node: Node = {
        company,
        heading: Math.random() * Math.PI * 2,
        x: Math.random() * width,
        y: Math.random() * height,
        delay: 0,
        folded: false,
        away: false,
        hover: false,
        view,
        art,
        ring,
        source: textures[i],
      };
      view.on("pointertap", (e) => {
        e.stopPropagation();
        this.pause(company.slug);
        this.onDotClick(company.slug);
      });
      view.on("pointerover", () => (node.hover = true));
      view.on("pointerout", () => (node.hover = false));
      this.dots.addChild(view);
      return node;
    });
    this.sim.nodes(this.nodes);
    this.redraw();
    this.setLens(this.lens, this.place, true);
  }

  /** Size of the visible area and the space the shell's bars take at its edges. */
  setViewport(width: number, height: number, insets: Insets) {
    this.viewport = { width, height, insets };
    if (this.updateRadius() && this.nodes.length) this.redraw();
    this.setLens(this.lens, this.place, true);
  }

  /** Re-read the config object after it was changed (the tuning panel does this). */
  applyConfig() {
    this.sim.velocityDecay(physics.damping);
    this.updateRadius();
    if (this.nodes.length) this.redraw();
  }

  /** Frames per second the renderer is reaching. */
  fps() {
    return this.app.ticker.FPS;
  }

  private updateRadius() {
    const radius = deviceOf(this.viewport) === "phone" ? dot.radiusPhone : dot.radiusDesktop;
    const changed = radius !== this.radius;
    this.radius = radius;
    this.refreshCollide();
    return changed;
  }

  /** Folded dots pile up at their Cluster's center, and away dots leave, so neither collides. */
  private collideRadius = (n: Node) => (n.folded || n.away ? 0 : this.radius + physics.collidePad);

  /** d3's collide force caches each node's radius when its radius function is set, so set it again. */
  private refreshCollide() {
    (this.sim?.force("collide") as ReturnType<typeof forceCollide<Node>> | undefined)
      ?.radius(this.collideRadius)
      .strength(physics.collideStrength);
  }

  /**
   * Switch Lens, or Place drill level ([] for the world, else address slugs). Float releases the dots back to where
   * they were; a grouped Lens pulls them to targets.
   */
  setLens(lens: LensId, place: string[] = [], relayout = false) {
    if (lens === this.lens && place.join("/") === this.place.join("/") && !relayout) return;
    this.place = place;
    const layout = layoutLens(lens, this.nodes.map((n) => n.company), this.viewport, place);
    this.setStageSize(layout.stageWidth, layout.stageHeight, layout.scrollLeft, !relayout);
    if (!relayout) {
      this.lensStart = performance.now();
      if (this.lens === "float") for (const n of this.nodes) n.home = { x: n.x!, y: n.y! };
      for (const n of this.nodes) n.delay = Math.random() * physics.staggerMs;
    }
    this.nodes.forEach((n, i) => {
      if (lens === "float") {
        if (!relayout) n.target = n.home;
      } else {
        n.target = layout.targets[i] ?? undefined;
      }
    });
    const folded = new Set(layout.clusters?.flatMap((c) => c.ids));
    const away = new Set(layout.away);
    this.nodes.forEach((n, i) => {
      n.folded = folded.has(i);
      n.away = away.has(i);
      n.view.eventMode = n.folded || n.away ? "none" : "static";
    });
    this.refreshCollide();
    const entering = !!layout.camera && (this.lens !== lens || !this.camera);
    this.lens = lens;
    this.setCamera(layout.camera, relayout && !entering);
    if (this.states) fadeTo(this.states, layout.states ? 1 : 0, 400, layout.states && !relayout ? CAMERA_MS / 2 : 0);
    // On the map, names appear once the camera has settled on them.
    this.drawTitles(layout.decorations, relayout, layout.camera && !relayout && !reducedMotion() ? CAMERA_MS : physics.transitionMs * 0.5);
    this.drawClusters(layout.clusters ?? [], relayout);
  }

  /**
   * Point the Place camera at a frame. Entering the map it starts on the whole world and eases in (already framed
   * under reduced motion, or when only re-laying out); leaving it, the map fades out.
   */
  private setCamera(to: Camera | undefined, jump: boolean) {
    if (!to) {
      if (this.camera) fadeTo(this.map, 0, 300);
      this.camera = null;
      return;
    }
    if (!this.map.children.length) {
      this.states = drawBrazilStates();
      this.states.alpha = 0;
      this.map.addChild(drawWorld(), this.states);
    }
    // A re-layout while the camera is still easing (the bars settling as the Lens opens) keeps easing, to the new frame.
    const easing = !!this.camera && performance.now() - this.camera.start < CAMERA_MS;
    const from = (jump && !easing) || reducedMotion() ? to : this.camera ? this.cameraNow() : frame(WORLD, this.viewport);
    if (!this.camera) fadeTo(this.map, 1, 400);
    this.camera = { from, to, start: performance.now() };
    this.moveCamera();
  }

  private cameraNow(): Camera {
    const c = this.camera!;
    const t = ease(clamp((performance.now() - c.start) / CAMERA_MS, 0, 1));
    return { k: lerp(c.from.k, c.to.k, t), x: lerp(c.from.x, c.to.x, t), y: lerp(c.from.y, c.to.y, t) };
  }

  /** Where a point laid out under the final camera is right now, while the camera is still easing there. */
  private onCamera(p: Point): Point {
    if (!this.camera) return p;
    const now = this.cameraNow(), to = this.camera.to;
    return { x: ((p.x - to.x) / to.k) * now.k + now.x, y: ((p.y - to.y) / to.k) * now.k + now.y };
  }

  private moveCamera() {
    if (!this.camera) return;
    const now = this.cameraNow();
    this.map.scale.set(now.k);
    this.map.position.set(now.x, now.y);
    for (const [view, at] of this.clusterAt) {
      const p = this.onCamera(at);
      view.position.set(p.x, p.y);
    }
  }

  /** A dot's target as it stands this frame: on the map it rides the camera; the HQ-unknown tray does not. */
  private targetOf(n: Node): Point {
    return this.camera && n.company.place ? this.onCamera(n.target!) : n.target!;
  }

  /** Close enough to its Cluster to fold away behind it. */
  private near(n: Node) {
    if (!n.target) return false;
    const t = this.targetOf(n);
    return Math.hypot(n.x! - t.x, n.y! - t.y) < 2 * this.radius;
  }

  /** Cream circles with a brown hairline and count, yellow under the pointer; they fade in as their dots arrive. */
  private drawClusters(clusters: Cluster[], relayout: boolean) {
    fadeOutAll(this.clusters, this.app.stage, this.app.stage.getChildIndex(this.titles));
    this.clusterAt.clear();
    for (const c of clusters) {
      const view = new Container();
      const disc = new Graphics();
      const paint = (fill: number) => disc.clear().circle(0, 0, c.radius).fill(fill).stroke({ width: 1, color: tokens.brown, alignment: 0.5 });
      paint(tokens.cream);
      const count = new Text({
        text: String(c.count),
        style: { fontFamily: "Bricolage Grotesque", fontSize: clamp(c.radius * 0.6, 13, 30), fontWeight: "600", fill: tokens.brown },
      });
      count.anchor.set(0.5);
      view.addChild(disc, count);
      view.eventMode = "static";
      view.hitArea = new Circle(0, 0, c.radius);
      view.on("pointerover", () => paint(tokens.yellow));
      view.on("pointerout", () => paint(tokens.cream));
      view.on("pointertap", (e) => {
        e.stopPropagation();
        this.onClusterClick(c.key);
      });
      this.clusters.addChild(view);
      this.clusterAt.set(view, { x: c.x, y: c.y });
      view.alpha = relayout ? 1 : 0;
      if (!relayout) fadeTo(view, 1, 400, physics.transitionMs * 0.4);
    }
    this.moveCamera();
  }

  /**
   * Grow or shrink the canvas (and with it the scroll range). When leaving a grouped Lens the shrink waits
   * until the dots are back, so they are not squashed against the new bottom edge on the way.
   */
  private setStageSize(width: number, height: number, scrollLeft: number, delayShrink: boolean) {
    clearTimeout(this.shrinkTimer);
    const apply = () => {
      this.stageWidthPx = width;
      this.stageHeightPx = height;
      this.app.renderer.resize(width, height);
      if (scrollLeft > 0) this.host.scrollTo({ left: scrollLeft });
      this.host.dispatchEvent(new Event("stagesize")); // the shell's pan arrows listen for this
    };
    if (delayShrink && (height < this.stageHeightPx || width < this.stageWidthPx)) {
      this.host.scrollTo({ top: 0, left: 0, behavior: "smooth" });
      this.shrinkTimer = window.setTimeout(apply, physics.transitionMs * 1.6 + physics.staggerMs);
    } else apply();
  }

  /** Titles fade in after `delay` ms, once the dots have mostly arrived (immediately when only re-laying out). */
  private drawTitles(decorations: Decoration[], relayout: boolean, delay: number) {
    fadeOutAll(this.titles, this.app.stage);
    const start = performance.now() + (relayout ? -Infinity : delay);
    for (const d of decorations) {
      const text = new Text({
        text: d.text,
        style: { fontFamily: "Bricolage Grotesque", fontSize: 15, fontWeight: "600", fill: tokens.brown },
      });
      text.anchor.set(0.5, 1);
      text.position.set(d.x, d.y);
      text.alpha = 0;
      const parts: Container[] = [text];
      if (d.icon) {
        const icon = new Graphics();
        drawIcon(icon, d.icon, tokens.brown);
        icon.position.set(d.x, d.y - 33);
        icon.alpha = 0;
        parts.push(icon);
      }
      this.titles.addChild(...parts);
      const fade = () => {
        if (text.destroyed) return;
        const alpha = clamp((performance.now() - start) / 400, 0, 1);
        for (const part of parts) part.alpha = alpha;
        if (alpha < 1) requestAnimationFrame(fade);
      };
      fade();
    }
  }

  /** Stop one dot where it is and mark it selected. */
  pause(slug: string) {
    const node = this.nodes.find((n) => n.company.slug === slug);
    if (!node) return;
    this.resume();
    this.paused = node;
    node.fx = node.x;
    node.fy = node.y;
    node.ring.clear().circle(0, 0, this.radius).stroke({ width: 2, color: tokens.yellow, alpha: 1, alignment: 0 });
  }

  /** Let the paused dot drift again. */
  resume() {
    const node = this.paused;
    if (!node) return;
    node.fx = node.fy = null;
    this.paused = null;
    this.drawRing(node);
  }

  /** Height of the stage in px (the viewport height for Float). */
  stageHeight() {
    return this.stageHeightPx;
  }

  // ---- drawing ---------------------------------------------------------------------------

  /**
   * Bake every logo into a circle texture. A mask per dot would break the GPU batch 130 times a frame
   * (the cause of the lag); one pre-clipped sprite per dot batches into a few draw calls.
   */
  private redraw() {
    const r = this.radius;
    const resolution = Math.min(2, window.devicePixelRatio || 1);
    for (const n of this.nodes) {
      n.baked?.destroy(true);
      n.baked = this.bake(n.source, r, resolution);
      n.art.texture = n.baked;
      n.view.hitArea = new Circle(0, 0, r);
      if (n === this.paused) n.ring.clear().circle(0, 0, r).stroke({ width: 2, color: tokens.yellow, alpha: 1, alignment: 0 });
      else this.drawRing(n);
    }
  }

  private bake(source: Texture, r: number, resolution: number) {
    const { width: tw, height: th } = source;
    // Squarish marks cover the circle; wide wordmarks are fitted inside it so they stay readable.
    const aspect = Math.max(tw, th) / Math.min(tw, th);
    const sprite = new Sprite(source);
    sprite.anchor.set(0.5);
    sprite.scale.set(aspect < 1.25 ? (2 * r) / Math.min(tw, th) : (1.7 * r) / Math.max(tw, th));
    const disc = new Graphics().circle(0, 0, r).fill(0xffffff);
    const mask = new Graphics().circle(0, 0, r).fill(0xffffff);
    sprite.mask = mask;
    const holder = new Container();
    holder.addChild(disc, sprite, mask);
    const texture = this.app.renderer.generateTexture({
      target: holder,
      frame: new Rectangle(-r, -r, 2 * r, 2 * r),
      resolution,
      antialias: true,
    });
    holder.destroy({ children: true });
    return texture;
  }

  /** The ring is drawn by the renderer, never baked into the image. */
  private drawRing(n: Node) {
    n.ring.clear().circle(0, 0, this.radius).stroke({ width: 1, color: tokens.brown, alpha: dot.ringOpacity, alignment: 0 });
  }

  // ---- forces ----------------------------------------------------------------------------

  private drift() {
    const t = performance.now() - this.lensStart;
    const k = this.lens === "float" ? 1 : lerp(1, physics.lensDrift, ease(Math.min(1, t / physics.transitionMs)));
    for (const n of this.nodes) {
      n.heading += (Math.random() - 0.5) * physics.wander;
      n.vx! += Math.cos(n.heading) * physics.drift * k;
      n.vy! += Math.sin(n.heading) * physics.drift * k;
    }
  }

  /** Pull toward the Lens target; back in Float, pull home for the transition, then let go. */
  private lensPull() {
    const now = performance.now();
    for (const n of this.nodes) {
      if (!n.target) continue;
      const target = this.targetOf(n);
      const t = (now - this.lensStart - n.delay) / physics.transitionMs;
      if (t <= 0) continue;
      let s: number;
      if (this.lens !== "float") s = physics.lensPull * ease(Math.min(1, t));
      else {
        if (t >= 1.6) {
          n.target = undefined;
          continue;
        }
        s = physics.lensPull * Math.sin(Math.min(1, t / 1.6) * Math.PI);
      }
      n.vx! += (target.x - n.x!) * s;
      n.vy! += (target.y - n.y!) * s;
    }
  }

  private cursor() {
    const ptr = this.pointer;
    if (!ptr) return;
    const R = physics.cursorRadius;
    for (const n of this.nodes) {
      const dx = n.x! - ptr.x;
      const dy = n.y! - ptr.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > R) continue;
      const f = physics.cursorForce * (1 - d / R) ** 2;
      n.vx! += (dx / d) * f;
      n.vy! += (dy / d) * f;
    }
  }

  /** Soft walls inset from the shell's bars: a gentle push one radius early, a hard clamp at the edge. */
  private walls() {
    const { insets } = this.viewport;
    const r = this.radius;
    const L = insets.left + r, T = insets.top + r;
    const R = this.stageWidthPx - insets.right - r, B = this.stageHeightPx - insets.bottom - r;
    const k = 0.01;
    for (const n of this.nodes) {
      if (n.away) continue; // leaving the frame on purpose
      if (n.x! < L + r) n.vx! += (L + r - n.x!) * k;
      if (n.x! > R - r) n.vx! -= (n.x! - R + r) * k;
      if (n.y! < T + r) n.vy! += (T + r - n.y!) * k;
      if (n.y! > B - r) n.vy! -= (n.y! - B + r) * k;
      // Bounce only a dot still moving outward; reversing one already heading back in (a strong Lens pull)
      // would throw it into the wall again every tick and leave it stuck there.
      if (n.x! < L || n.x! > R) {
        if ((n.x! < L && n.vx! < 0) || (n.x! > R && n.vx! > 0)) n.vx! *= -0.3;
        n.x = clamp(n.x!, L, R);
      }
      if (n.y! < T || n.y! > B) {
        if ((n.y! < T && n.vy! < 0) || (n.y! > B && n.vy! > 0)) n.vy! *= -0.3;
        n.y = clamp(n.y!, T, B);
      }
    }
  }
}

const fading = new WeakMap<Container, number>();
/** Ease an object's alpha to a value over `ms`, after `delay` ms. A later fade of the same object takes over. */
function fadeTo(obj: Container, to: number, ms: number, delay = 0) {
  const id = (fading.get(obj) ?? 0) + 1;
  fading.set(obj, id);
  const t0 = performance.now() + delay;
  let from: number | null = null;
  const step = () => {
    if (obj.destroyed || fading.get(obj) !== id) return;
    if (performance.now() < t0) return void requestAnimationFrame(step);
    from ??= obj.alpha;
    const t = clamp((performance.now() - t0) / ms, 0, 1);
    obj.alpha = lerp(from, to, t);
    if (t < 1) requestAnimationFrame(step);
  };
  step();
}

/** Move a layer's children onto a layer of their own that fades out and is then destroyed, instead of vanishing. */
function fadeOutAll(from: Container, stage: Container, index = stage.children.length) {
  const olds = from.removeChildren();
  if (!olds.length) return;
  const layer = new Container();
  layer.addChild(...olds);
  stage.addChildAt(layer, Math.min(index, stage.children.length));
  const t0 = performance.now();
  const out = () => {
    const a = 1 - clamp((performance.now() - t0) / 180, 0, 1);
    layer.alpha = a;
    if (a > 0) requestAnimationFrame(out);
    else layer.destroy({ children: true });
  };
  out();
}
