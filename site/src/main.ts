import "./style.css";
import { Engine } from "./engine/engine";
import data from "./data/companies.json";
import { mount } from "svelte";
import Shell from "./shell/Shell.svelte";
import Card from "./shell/Card.svelte";
import Profile from "./shell/Profile.svelte";
import Roster from "./shell/Roster.svelte";
import Pan from "./shell/Pan.svelte";
import type { Insets, LensId } from "./engine/lens";
import { hashOf, parseHash, type Route } from "./routes";
import { LENSES, VIEWS } from "./shell/shell-data";
import { nav } from "./shell/nav.svelte";
import { engineCompanyOf } from "./engine-data";
import { placeLevels } from "./engine/place";

// Logo files live in site/logos/ (circles in site/logos/circles/); Vite hashes and copies them into the build with relative URLs.
const logoUrls = import.meta.glob<string>(["../logos/*", "../logos/circles/*"], { eager: true, query: "?url", import: "default" });
const logoUrl = (path: string) => logoUrls[`../${path}`] ?? "";

const host = document.getElementById("stage")!;
const engine = new Engine();

// The shell reports its bar heights; the engine keeps dots clear of them, also after a resize.
let insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
let ready = false;
const fit = () => ready && engine.setViewport(host.clientWidth, host.clientHeight, insets);

const companies = data.companies.map((c) => engineCompanyOf(c, logoUrl(c.logo)));
/** The Place levels below the world, by address path, with their names for the breadcrumb. */
const levels = placeLevels(companies);

// The address is the source of truth for Lens, View, Place level and Company; the browser history follows it.
const known = {
  lenses: LENSES.filter((l) => l.built).map((l) => l.id),
  views: VIEWS.filter((v) => v.built).map((v) => v.id),
  companies: data.companies.map((c) => c.slug),
  places: [...levels.keys()],
};
const closeCard = () => {
  nav.card = null;
  engine.resume();
};
const apply = (route: Route) => {
  if (nav.card) closeCard();
  // Views arrive with their own tickets; until then the dots keep floating. A Company profile covers the page.
  nav.company = route.kind === "company" ? route.slug : null;
  if (route.kind === "lens") {
    nav.lens = route.id;
    nav.place = route.place ?? [];
    if (ready) engine.setLens(route.id as LensId, nav.place);
  }
};
/** The Place level at `place` ([] for the world). */
const goPlace = (place: string[]) => go(place.length ? { kind: "lens", id: "place", place } : { kind: "lens", id: "place" });
/** Up one Place level: Esc and a click on empty map. False when there is nothing above. */
const up = () => {
  if (nav.lens !== "place" || !nav.place.length || nav.company) return false;
  goPlace(nav.place.slice(0, -1));
  return true;
};
// Esc goes up a level, unless it is closing a dialog (the Company card, About) or the Views menu; capture sees them still open.
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !document.querySelector("[aria-modal='true'], #views-menu")) up();
}, { capture: true });
const go = (route: Route) => {
  const hash = hashOf(route);
  if (location.hash !== hash && !(hash === "#/" && (location.hash === "" || location.hash === "#"))) location.hash = hash;
};
addEventListener("hashchange", () => {
  const route = parseHash(location.hash, known);
  apply(route);
  // Rewrite a broken address to the one it resolved to.
  if (hashOf(route) !== location.hash && location.hash !== "") history.replaceState(null, "", hashOf(route));
});

mount(Shell, {
  target: document.getElementById("shell")!,
  props: {
    get activeLens() {
      return nav.lens;
    },
    onLens: (id: string) => go({ kind: "lens", id }),
    // World › Brazil › São Paulo: each level's name and address, shown below the world.
    get trail() {
      if (nav.lens !== "place" || !nav.place.length) return [];
      return [{ label: "World", place: [] }, ...nav.place.map((_, i) => {
        const place = nav.place.slice(0, i + 1);
        return { label: levels.get(place.join("/")) ?? place[i], place };
      })];
    },
    onPlace: goPlace,
    onInsets: (next: Insets) => {
      insets = next;
      fit();
    },
  },
});

// The Company card (closeCard is above): a clicked dot pauses and the card opens; closing it lets the dot drift again.
const cardCompany = () => data.companies.find((c) => c.slug === nav.card);
mount(Card, {
  target: document.getElementById("card")!,
  props: {
    get company() {
      return cardCompany();
    },
    logoUrl,
    onClose: closeCard,
    onOpen: (slug: string) => go({ kind: "company", slug }),
  },
});

// The Company profile: a full page at #/company/<slug>; the way back returns to the Lens it was opened from.
mount(Profile, {
  target: document.getElementById("profile")!,
  props: {
    get company() {
      return data.companies.find((c) => c.slug === nav.company);
    },
    logoUrl,
    onBack: () => (nav.lens === "place" ? goPlace(nav.place) : go({ kind: "lens", id: nav.lens })),
  },
});
mount(Pan, { target: document.getElementById("pan")!, props: { host } });
mount(Roster, { target: document.getElementById("roster")!, props: { companies: data.companies } });

// A shared profile link shows at once, without waiting for the engine.
nav.company = (() => {
  const route = parseHash(location.hash, known);
  return route.kind === "company" ? route.slug : null;
})();

new ResizeObserver(fit).observe(host);

await document.fonts.load('600 15px "Bricolage Grotesque"').catch(() => {});
await engine.init(host);
await engine.load(companies);
ready = true;
fit();
{
  const route = parseHash(location.hash, known);
  if (location.hash !== "" && hashOf(route) !== location.hash) history.replaceState(null, "", hashOf(route));
  apply(route);
}

engine.onDotClick = (slug) => (nav.card = slug);
engine.onClusterClick = (key) => goPlace(key.split("/"));
// On the map, a click on empty canvas closes an open Company card, else goes up a level. Other Lenses ignore it.
engine.onBackgroundClick = () => nav.lens === "place" && (nav.card ? closeCard() : up());

// TEMPORARY: physics sliders, dev server only. Delete src/tune.ts and this line when tuning is done.
if (import.meta.env.DEV) (await import("./tune")).mountTune(engine);
