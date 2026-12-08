// The site data file's company -> what the engine needs to draw and lay out its Logo dot.
import type data from "./data/companies.json";
import type { EngineCompany } from "./engine/engine";
import { STATUSES, type Status } from "./engine/lens";

type SiteCompany = (typeof data.companies)[number];

export function engineCompanyOf(c: SiteCompany, logoUrl: string): EngineCompany {
  return {
    slug: c.slug,
    name: c.name,
    logoUrl,
    fund: c.fund,
    sector: String(c.fields.sector?.value ?? ""),
    status: statusOf(c),
    acquirer: c.fields.acquirer?.value,
    yearFounded: c.fields.year_founded?.value,
    place: c.place ?? undefined,
  };
}

/** The data check refuses any other Status, so an unknown one means the data file was built around it: fail loudly. */
function statusOf(c: SiteCompany): Status {
  const value = c.fields.status?.value;
  if (!STATUSES.includes(value as Status)) throw new Error(`${c.slug}: unknown Status ${JSON.stringify(value)}`);
  return value as Status;
}
