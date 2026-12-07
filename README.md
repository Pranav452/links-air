# Links Air Import

Public website for Links air-import consolidation from origins worldwide into Links' destination airports: a cargo flight board for those gateways, air waybill / house bill / flight tracking, the weekly consol schedule, an operators directory and a contact page. Its structure follows airport cargo community sites, with Links branding throughout.

The set of destination airports (gateways) is data, not code: `DataSource.listGateways()` returns them sorted by volume and the header bar, home page, footer, flight filters and operator filters all read that list.

## Run

```bash
npm install
npm run dev      # http://localhost:3240 (start it from inside this folder, or Tailwind stops working)
npm run build && npm start
```

Live mode needs the ERP database variables (see below). For a local run against the database without copying
credentials into this folder, export just those variables from another env file into the shell, then start as usual
(`node --env-file=… next dev` does not work: Next's dev server passes it on through NODE_OPTIONS, which Node refuses):

```powershell
Get-Content <env file> | Where-Object { $_ -match '^MSSQL_MANILAL_' } | ForEach-Object { $k, $v = $_ -split '=', 2; Set-Item "env:$k" $v.Trim('"') }
npm run dev
```

## Pages

| Route | What it shows |
| --- | --- |
| `/` | Hero with track box, KPIs, next arrivals, consol teaser, gateways, how a consol moves |
| `/flights`, `/flights/[id]` | Arrivals/departures board, filters in the URL, 20 rows/page from `/api/flights`, auto-refresh every 60 s while visible; flight detail with Links consols on board |
| `/track`, `/track/[ref]`, `/track/flight/[no]` | MAWB (`PPP-SSSSSSSS`, mod-7 check digit), Links house bill (`LNK` + 7 digits) or flight number; route, legs, milestone timeline, house bills |
| `/consol` | Weekly consol services by origin, cut-off countdown, next departures |
| `/operators`, `/operators/[slug]` | Directory of airlines, GSAs, handlers, brokers, hauliers, Links offices |
| `/contact` | Contact channels, Links offices, form that opens a prefilled email (no backend), FAQ |

## Data

Everything reads through `lib/source` (`DATA_MODE`, default `sample`). The sample source is a deterministic generator seeded by the date (site time zone), so the board looks live and any MAWB with a correct check digit returns a shipment. Airlines are real (name, IATA code, AWB prefix); flight numbers, times, loads and every non-airline operator are fictional. While in sample mode, the header shows a "Sample data" pill and pages are `noindex`.

Configuration (see `.env.example`):

| Variable | Default | Meaning |
| --- | --- | --- |
| `DATA_MODE` | `sample` | `sample` or `live` |
| `NEXT_PUBLIC_SITE_TIME_ZONE` | `Asia/Kolkata` | IANA zone for every displayed time, "today" and the sample generator; read once in `lib/site.ts`. Headers show the zone label derived via Intl (e.g. "IST"). |
| `MSSQL_MANILAL_HOST`, `_PORT`, `_USER`, `_PASSWORD`, `_DATABASE` | none | Live mode: the MP Cargo ERP database (SQL Server) |
| `AIRLABS_API_KEY` / `AERODATABOX_API_KEY` (+ `AERODATABOX_HOST`) | none | Live mode, optional: flight-status overlay |
| `FLIGHT_STATUS_MAX_CALLS_PER_DAY` / `_PER_MONTH` | 12 / 350 (AirLabs) or 190 (AeroDataBox) | Flight-status call budget |

Sample destinations are BOM, DEL, MAA, BLR, HYD, AMD, DXB and CMB; origins are worldwide. `lib/gateways.ts` is only an IATA to city/country lookup for display, not a whitelist.

Each source also publishes `capabilities` (`lib/types.ts`, `SourceCapabilities`); pages and the API hide what a source cannot show.

## Live mode

`DATA_MODE=live` serves real Links air imports from the MP Cargo ERP database (`lib/source/live`, server only).

- **Read only.** The app runs parameterised `SELECT`s only (`lib/source/live/db.ts` refuses anything else) with `WITH (NOLOCK)` and a read-intent connection. For production, create a dedicated SQL login with `SELECT` permission on just `TBL_IMP_IMPORT`, `Tbl_Imp_Mst_DateOfROD`, `Tbl_Imp_Mst_Delivery`, `city` and `city_master` (no other tables, no write, no `EXECUTE`), and use it in `MSSQL_MANILAL_*`. Never reuse an application or admin login.
- **Snapshot.** All air-import jobs (safe columns only) are held in memory and reloaded when older than 10 minutes, in the background (stale-while-revalidate, one load at a time). If the database is unreachable the last snapshot keeps serving and one line is logged; before the first successful load, pages show "data temporarily unavailable" and the API answers 503 `{ code: 'unavailable' }`. Every list filters and paginates (20 per page) on the snapshot.
- **Privacy.** Public responses carry flight number and date, ETA/ATA, origin, gateway, airline, pieces, gross weight, the queried MAWB/HAWB, counts and milestone dates. Never party names or addresses, goods, values, duty, Bill of Entry numbers, staff columns or remarks, and never other visitors' tracking keys: consols show house bill counts only, flights show Links totals only, and a house bill result does not reveal its master air waybill.
- **What is shown.** Arrivals only (no departures board). Flight groups are (flight number, date, origin, gateway); ERP records have dates, not times, so times show as "time TBC" unless the flight-status API supplies them. Status without the API: ATA recorded = Arrived, date passed = Landed "per schedule", otherwise Scheduled. The consol page shows real origin to gateway lanes over the last 90 days; the directory lists airlines that carried Links imports in the last year plus the Links offices.
- **Mappings.** ERP city codes to airports, branches to gateways and AWB prefixes to airlines live in `lib/source/live/mapping.ts` and `lib/airlines.ts`. Unmapped codes show as recorded in the ERP; add them there.

### Flight-status overlay (optional)

With `AIRLABS_API_KEY` (preferred) or `AERODATABOX_API_KEY` set, flights get real scheduled, estimated and actual times and statuses (`lib/flightstatus`), shown with "Live status by …" attribution. To stay inside free allowances, a flight is only looked up from 12 h before its date until 12 h after its arrival date, results are cached (60 min found, 15 min not found), at most 2 lookups run at a time with a ~4 s page wait, and calls are capped per day and month. The counters persist in `.data/flightstatus-usage.json` (gitignored; the folder must be writable, otherwise counters stay in memory). Everything fails soft to ERP dates.

**Free tiers are for personal / non-commercial use.** A public company site is commercial use: buy a paid plan (for example AeroDataBox Pro, about USD 8 a month, or an AirLabs paid plan) before going public, and raise the caps to match.

## Before publishing

- Replace the `TODO: confirm` company details in `lib/site.ts` and the four "Links office" entries in `lib/source/sample/operators.ts`.
- Decide the domain for the site.
- Switch to `DATA_MODE=live` with a read-only database login, and a paid flight-status plan if the overlay is wanted.
