# Map pin locations (lat/lng)

Bar, cafe, and restaurant pins live in **`drinks.json`**, **`coffee.json`**, and **`food.json`**. Edit those files (or run the sync scripts below); do not maintain `philly-dates/places.json` or `coffee-map/places.json` — those apps are archived.

## One place, several lists

The app loads all three files into one list. A place that appears in more than one file under the same name (ignoring case and punctuation) shows up once, tagged with every list it is on — so a bar that also serves dinner belongs in both `drinks.json` and `food.json`. Chains with several locations are matched only when the pins are within 200 m. When the files disagree on a pin, `drinks.json` wins, then `coffee.json`, then `food.json`.

`cuisine` (optional, `drinks.json` and `food.json`) is the short label shown on the pick-a-place cards and in lists, such as `"Sushi"` or `"Belgian beer bar"`. It is set by hand. When it is missing the app guesses from the name (and, for food-only places, the description), and shows nothing if it cannot tell.

## Recommended workflow

1. **Best accuracy (places with `googlePlaceId`):**
   ```bash
   export GOOGLE_PLACES_API_KEY=your_key
   cd philly-dates
   node sync-google-locations.js --provider google --threshold 50
   node sync-google-addresses.js
   node fetch-google-hours.js --catalog drinks
   ```
   Scripts write **`coffee-drinks-map/drinks.json`** (use `--catalog coffee` or `--catalog food` for the other catalogs; `sync-google-locations.js --catalog coffee` updates **`coffee.json`**).

2. **Align pins with OSM map labels (restaurant/bar POI nodes):**
   ```bash
   ./scripts/align-all-map-pins.sh
   ```

3. **No API key (OSM Photon, address-based):**
   ```bash
   ./scripts/sync-drink-catalog-locations.sh
   ```
   Results are cached in `scripts/location-photon-cache.json`. Moves over **1200 m** are skipped unless you pass `--allow-large-moves`.

   After a bulk photon run, `python3 scripts/reconcile-location-sync.py` can apply manual corrections documented in that script.

## Hours backfill (Google, chunked)

Green/red map pins need a structured **`hours`** object (`Monday` → `open` / `close`). The fetch script fills that from Google **Places API (New)** (`hoursSource: google`).

**Setup:** enable Places API (New) in Google Cloud, create an API key, then:

```bash
export GOOGLE_PLACES_API_KEY=your_key
cd philly-dates
```

**Order:** **food** (largest gap), then **coffee**, then any **drinks** still missing `hoursSource: google`.

Run in batches (~50 places ≈ ~100 API calls). Repeat until few skips:

```bash
node fetch-google-hours.js --catalog food --limit 50
node fetch-google-hours.js --catalog coffee --limit 50
```

Or from the repo root:

```bash
./scripts/fetch-catalog-hours.sh food 50
./scripts/fetch-catalog-hours.sh coffee 50
```

**Optional first pass** (stores `googlePlaceId` so hours fetch can skip text search):

```bash
node sync-google-addresses.js --catalog food --all --limit 50
node sync-google-addresses.js --catalog coffee --all --limit 50
```

Spot fixes: `--only "Restaurant A,Cafe B"` or `--force` to re-fetch.

## Pins with no hours

Grey pins are places whose `hours` object is empty, even when the description or Instagram already mentions a time. List them and fill OpenStreetMap matches:

```bash
node scripts/audit-missing-hours.js --catalog drinks
node scripts/audit-missing-hours.js --catalog drinks --apply-osm
```

The same command works with `--catalog coffee` or `--catalog food`. It prints Instagram accounts that still have no happy-hour schedule (Static was one of these: the hours live on the post, not in `schedule`). Do not invent a happy hour from a handle alone. When a post or the official site states days and times, copy them into `schedule` and `hours`.

Google, for whatever OSM misses:

```bash
./scripts/fetch-catalog-hours.sh drinks 50 --only-empty
```

Coffee pins stuck **grey** with empty `hours: {}` (OSM placeholder): run

```bash
node fetch-google-hours.js --catalog coffee --only-empty --limit 50
```

Repeat until the script reports few skips. Commit updated JSON and open a PR (or merge small PRs per batch).

Billing: pay-per-request with monthly Maps Platform credit; see [Places usage and billing](https://developers.google.com/maps/documentation/places/web-service/usage-and-billing).

## Central Philly sweep

`coffee-drinks-map/sweep-central-philly.js` walks the box from Girard Ave to Snyder Ave and the Schuylkill to the Delaware in about 400 m tiles. Each tile is an Overpass query for restaurants, cafes, bars, pubs, fast food, biergartens, ice cream, breweries, and coffee shops. Open Brewery DB is the second source. There is no Google Places key in this repo, and Nearby Search is billed, so the script does not call it.

```bash
node coffee-drinks-map/sweep-central-philly.js
```

A finished tile is cached in `sweep-cache/` (not committed). `--from-cache` rebuilds the catalogs from that cache. The script only fills empty fields on places already in the catalogs, and it never deletes a place. `sweep-report.json` is the count and spot-check from the last run.

`node coffee-drinks-map/enrich-review.js` marks places the sweep added (`verified` 2026-11-29 with a `source`) as `review: pending`, copies OSM `contact:*` socials, and reads each pending place's own website for Instagram, Facebook, TikTok, a menu link, and a happy-hour link. A cafe or bar also gets a Food row when a cuisine tag or, for a cafe, a menu says it serves food. Pending places stay out of the live lists until Add on the Review screen.

## Verify a fix

- Open **Coffee & Drinks**, zoom to street level, confirm the pin sits on the building.
- Tap **Open in Maps** and compare to the pin.
